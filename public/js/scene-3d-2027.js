/**
 * @file scene-3d-2027.js
 * @brief Scene 3D Three.js + GLSL optique « Minuit 2027 · Le Lac & Le Sanctuaire » :
 *        - Eau bleue alpine realiste (GerstnerWaves, SubsurfaceScattering bleu, FresnelSchlick, CausticsProjection,
 *          AnisotropicSpecular et CursorDisplacement interactif a 8 sillages sous la souris/doigt),
 *        - Cycle Soleil couchant -> Crepuscule MieScattering -> Lune montante lie au decompte,
 *        - Rive opposee : ponton & 2 silhouettes accroupies (shore-lantern-ritual.glb) soufflant des lanternes qui avancent sur le lac,
 *        - 5 lanternes musicales au premier plan liees a la playlist M4A (pulsation or chaud + scintillement montant au clic),
 *        - Feux d'artifice a trajectoire courbe plongeant vers l'eau avant de rebondir vers le zenit,
 *        - Cercle horizontal rotatif des 6 Pierres d'Infini 1:1 + faisceaux celestes montants & branche noire de L'Ancien.
 */

import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { WISHES, FIREWORK_PALETTE } from './config.js';
import { buildCinematicNightEnv } from './bifrost-shaders.js';

/**
 * @brief Genere une texture Canvas procedurale (nuage, etincelle, petale, halo lanterne, disque solaire/lunaire).
 * @param {'cloud'|'spark'|'petal'|'lantern'|'celestial'} kind Type de sprite.
 * @return {THREE.CanvasTexture} Texture Three.js.
 */
function createSoftSprite(kind) {
  const size = (kind === 'cloud' || kind === 'celestial') ? 128 : 64;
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
  } else if (kind === 'celestial') {
    const g = ctx.createRadialGradient(mid, mid, 4, mid, mid, mid);
    g.addColorStop(0, 'rgba(255, 255, 250, 1)');
    g.addColorStop(0.28, 'rgba(255, 244, 214, 0.92)');
    g.addColorStop(0.55, 'rgba(255, 210, 130, 0.28)');
    g.addColorStop(1, 'rgba(255, 180, 90, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  } else {
    const grad = ctx.createRadialGradient(mid, mid, kind === 'cloud' ? 4 : 1, mid, mid, mid);
    if (kind === 'cloud') {
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
      grad.addColorStop(0.45, 'rgba(195, 222, 255, 0.22)');
      grad.addColorStop(1, 'rgba(12, 26, 54, 0)');
    } else if (kind === 'lantern') {
      grad.addColorStop(0, 'rgba(255, 248, 214, 0.96)');
      grad.addColorStop(0.28, 'rgba(255, 178, 68, 0.56)');
      grad.addColorStop(1, 'rgba(255, 118, 22, 0)');
    } else {
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.32, 'rgba(255, 228, 162, 0.78)');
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
 * @brief Cree le Lac Alpin Bleu optique GLSL : GerstnerWaves, SubsurfaceScattering bleu saphir, FresnelSchlick,
 *        CausticsProjection, AnisotropicSpecular (Soleil/Lune/Lanternes) et CursorDisplacement (sillage souris).
 * @param {number} lanternCount Nombre de lanternes suivies (max 14).
 * @return {{mesh: THREE.Mesh, uniforms: Record<string, {value: any}>}} Plan d'eau subdivise.
 */
function createOpticalBlueLakeMesh(lanternCount) {
  const lanternVecs = Array.from({ length: 14 }, () => new THREE.Vector4(999, 99, 999, 0));
  const wakeVecs = Array.from({ length: 8 }, () => new THREE.Vector4(999, 999, 99, 0));

  const uniforms = {
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uTwilight: { value: 0.35 }, // 0 = soleil couchant dore, 1 = pleine nuit lunaire bleue
    uSunDir: { value: new THREE.Vector3(0.25, 0.14, -0.95).normalize() },
    uSunColor: { value: new THREE.Color('#FF9E44') },
    uSkyZenith: { value: new THREE.Color('#0B224A') },
    uSkyHorizon: { value: new THREE.Color('#1B4F8C') },
    uLanternCount: { value: Math.min(14, lanternCount) },
    uLanterns: { value: lanternVecs },
    uWake: { value: wakeVecs },
    uBurstPos: { value: new THREE.Vector3(0, 10, -14) },
    uBurstColor: { value: new THREE.Color('#FFD06A') },
    uBurstPower: { value: 0 },
    uDarkVoid: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: `
      uniform float uTime;
      uniform vec4 uWake[8];
      varying vec3 vWorldPos;
      varying float vWaveH;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // 3 ondes de Gerstner multi-frequences
        float g1 = sin(wp.x * 0.85 + wp.z * 0.55 + uTime * 1.35) * 0.032;
        float g2 = cos(wp.x * 1.75 - wp.z * 1.30 + uTime * 1.95) * 0.018;
        float g3 = sin(wp.x * 3.10 + wp.z * 2.60 - uTime * 2.60) * 0.009;

        // CursorDisplacement : ondes physiques soulevees au passage du curseur sur l'eau
        float cursorH = 0.0;
        for (int i = 0; i < 8; i++) {
          vec4 wk = uWake[i];
          if (wk.w > 0.001) {
            float d = length(wp.xz - wk.xy);
            float radius = wk.z * 3.4;
            float band = exp(-pow((d - radius) * 2.1, 2.0));
            cursorH += sin((d - radius) * 9.5) * band * wk.w * 0.085;
          }
        }

        vWaveH = g1 + g2 + g3 + cursorH;
        wp.y += vWaveH;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uCamPos;
      uniform float uTwilight;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyZenith;
      uniform vec3 uSkyHorizon;
      uniform int uLanternCount;
      uniform vec4 uLanterns[14];
      uniform vec4 uWake[8];
      uniform vec3 uBurstPos;
      uniform vec3 uBurstColor;
      uniform float uBurstPower;
      uniform float uDarkVoid;
      varying vec3 vWorldPos;
      varying float vWaveH;

      void main() {
        vec2 p = vWorldPos.xz;

        // NormalMapBlending analytique macro + micro-vagues (zero aspect plastique lisse !)
        float nx = cos(p.x * 1.6 + p.y * 0.9 + uTime * 1.5) * 0.07
                 + cos(p.x * 4.8 - p.y * 3.9 + uTime * 2.7) * 0.045
                 + sin(p.x * 10.5 + p.y * 8.2 - uTime * 3.6) * 0.022;
        float nz = sin(p.x * 1.3 - p.y * 1.8 + uTime * 1.4) * 0.07
                 + sin(p.x * 5.2 + p.y * 4.4 - uTime * 2.5) * 0.045
                 + cos(p.x * 9.4 - p.y * 11.0 + uTime * 3.4) * 0.022;

        // Perturbation normale dynamique du sillage curseur (CursorDisplacement)
        float wakeFoam = 0.0;
        for (int i = 0; i < 8; i++) {
          vec4 wk = uWake[i];
          if (wk.w > 0.001) {
            vec2 diff = p - wk.xy;
            float d = length(diff) + 0.0001;
            float radius = wk.z * 3.4;
            float ring = exp(-pow((d - radius) * 2.2, 2.0)) * wk.w;
            float slope = cos((d - radius) * 10.5) * ring * 0.34;
            nx += (diff.x / d) * slope;
            nz += (diff.y / d) * slope;
            wakeFoam += ring * (0.55 + 0.45 * sin((d - radius) * 12.0));
          }
        }

        vec3 N = normalize(vec3(-nx, 1.0, -nz));
        vec3 V = normalize(uCamPos - vWorldPos);

        // FresnelSchlick optique de l'eau (R0 = 0.022)
        float cosTheta = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = 0.022 + 0.978 * pow(1.0 - cosTheta, 4.6);

        // RaymarchingDepth + SubsurfaceScattering bleu glacier / saphir (JAMAIS noir !)
        float shoreDepth = clamp((vWorldPos.x + 1.8) / 7.5, 0.0, 1.0);
        vec3 shallowTurquoise = mix(vec3(0.08, 0.38, 0.62), vec3(0.05, 0.28, 0.52), uTwilight);
        vec3 deepSapphire = mix(vec3(0.04, 0.19, 0.40), vec3(0.03, 0.14, 0.32), uTwilight);
        vec3 waterBody = mix(shallowTurquoise, deepSapphire, shoreDepth);

        // CausticsProjection pres de la berge enneigee
        float caust = pow(0.5 + 0.5 * sin(p.x * 3.6 + sin(p.y * 2.9 + uTime * 1.8) * 1.6), 3.0);
        waterBody += vec3(0.06, 0.22, 0.38) * caust * (1.0 - shoreDepth) * 0.65;
        // Diffusion sous-marine dans les cretes de vagues
        waterBody += vec3(0.05, 0.24, 0.44) * clamp(vWaveH * 9.0 + 0.25, 0.0, 1.0) * 0.38;

        // Reflet du ciel (MieScattering crepuscule -> nuit)
        vec3 R = reflect(-V, N);
        float skyGrad = clamp(R.y * 1.6 + 0.15, 0.0, 1.0);
        vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, skyGrad);

        // AnisotropicSpecular : chemin scintillant du Soleil couchant puis de la Lune sur l'eau
        vec3 H = normalize(uSunDir + V);
        float specAniso = pow(max(0.0, dot(normalize(vec3(N.x * 0.55, N.y, N.z * 1.35)), H)), 140.0);
        float specBroad = pow(max(0.0, dot(N, H)), 26.0);
        vec3 celestialGlint = uSunColor * (specAniso * 1.35 + specBroad * 0.28);

        // Reflets dores animes + ondes concentriques des lanternes qui naviguent sur le lac
        vec3 lanternGlow = vec3(0.0);
        for (int i = 0; i < 14; i++) {
          if (i >= uLanternCount) break;
          vec4 L = uLanterns[i];
          float dx = (p.x - L.x) + N.x * 0.85;
          float dz = p.y - L.z;
          float stretchZ = dz > -0.6 ? dz * 0.22 : dz * 0.72;
          float colDist = sqrt(dx * dx * 3.6 + stretchZ * stretchZ * 0.42);
          float hAtten = exp(-max(0.0, L.y + 0.14) * 0.45);
          float shimmer = 0.68 + 0.32 * sin(p.y * 17.0 - uTime * 5.8 + float(i) * 1.9);
          float streak = exp(-colDist * 2.15) * hAtten * shimmer * max(0.45, L.w);

          float r2d = length(p - L.xz);
          float ringW = sin(r2d * 13.5 - uTime * 4.4) * exp(-r2d * 1.35) * L.w;
          lanternGlow += vec3(1.0, 0.68, 0.24) * (streak * 1.15 + max(0.0, ringW) * 0.48);
        }

        // Eclat d'onde cristalline bleue-or sous le curseur
        vec3 cursorGlow = mix(vec3(0.32, 0.78, 1.0), vec3(1.0, 0.82, 0.44), 0.35) * clamp(wakeFoam, 0.0, 1.2) * 0.62;

        // Reflet des feux d'artifice
        float bDx = (p.x - uBurstPos.x) * 0.16 + N.x * 0.45;
        float bDz = (p.y - uBurstPos.z) * 0.075;
        vec3 fireworkRefl = uBurstColor * exp(-(bDx * bDx + bDz * bDz) * 1.7) * uBurstPower * 0.92;

        vec3 surfaceCol = mix(waterBody, skyRefl, clamp(fresnel * 0.78 + 0.16, 0.0, 0.88))
                        + celestialGlint + lanternGlow + cursorGlow + fireworkRefl;
        surfaceCol *= (1.0 - uDarkVoid * 0.84);

        float shoreAlpha = smoothstep(-2.5, -0.35, vWorldPos.x);
        gl_FragColor = vec4(surfaceCol, shoreAlpha * 0.96);
      }
    `,
  });

  const geo = new THREE.PlaneGeometry(68, 60, 110, 96);
  geo.rotateX(-Math.PI * 0.5);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(16.0, -0.14, -22.0);
  return { mesh, uniforms };
}

/**
 * @brief Cree le Cercle Horizontal Rotatif des 6 Pierres d'Infini + rayons celestes montants vers le ciel
 *        + branche de fumee noire de L'Ancien quand une Pierre est retiree !
 * @param {THREE.CanvasTexture} sparkTex Texture de particule.
 * @return {{group: THREE.Group, radius: number, update: (t: number, dt: number, splitAngle: number|null) => void}} Anneau horizontal.
 */
function createHorizontalStoneCircle(sparkTex) {
  const group = new THREE.Group();
  const radius = 1.32;

  // Anneau principal ambre-or horizontal + second anneau fin contre-rotatif
  const ringUni = { uTime: { value: 0 }, uDim: { value: 1.0 } };
  const ringMat = new THREE.ShaderMaterial({
    uniforms: ringUni,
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
        float flow = vUv.x * 24.0 - uTime * 3.4;
        float wisp = 0.55 + 0.45 * sin(flow + sin(vUv.y * 12.566 + uTime * 2.2) * 1.5);
        float core = pow(sin(vUv.y * 3.14159), 1.5);
        vec3 col = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.86, 0.44), core * wisp);
        gl_FragColor = vec4(col * (0.9 + 0.6 * wisp) * uDim, core * 0.88 * uDim);
      }
    `,
  });

  const mainTorus = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.028, 12, 96), ringMat);
  mainTorus.rotation.x = Math.PI * 0.5;
  const innerTorus = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.78, 0.012, 10, 80), ringMat);
  innerTorus.rotation.x = Math.PI * 0.5;
  group.add(mainTorus, innerTorus);

  // Couronne de faisceaux lumineux de L'Ancien qui montent verticalement et se repercutent vers le ciel !
  const skyCrownMat = new THREE.ShaderMaterial({
    uniforms: ringUni,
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
        float tau = 6.2831853;
        float strands = pow(0.5 + 0.5 * sin(vUv.x * tau * 12.0 + sin(vUv.y * 7.0 - uTime * 3.2) * 1.6), 7.0);
        float pulse = 0.55 + 0.45 * sin(vUv.y * 14.0 - uTime * 5.2 + vUv.x * tau * 3.0);
        float vFade = smoothstep(0.0, 0.10, vUv.y) * pow(1.0 - vUv.y, 1.45);
        vec3 col = mix(vec3(1.0, 0.72, 0.24), vec3(0.45, 0.82, 1.0), vUv.y * 0.65);
        float alpha = strands * pulse * vFade * 0.52 * uDim;
        gl_FragColor = vec4(col * alpha * 1.8, alpha);
      }
    `,
  });
  const skyCrown = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.55, radius, 8.5, 64, 1, true), skyCrownMat);
  skyCrown.position.y = 4.25;
  group.add(skyCrown);

  // Particules ascendantes qui s'elevent du cercle vers la voute celeste
  const ascCount = 110;
  const ascPos = new Float32Array(ascCount * 3);
  const ascSeed = Float32Array.from({ length: ascCount }, () => Math.random());
  const ascGeo = new THREE.BufferGeometry();
  ascGeo.setAttribute('position', new THREE.BufferAttribute(ascPos, 3));
  const ascMat = new THREE.PointsMaterial({
    map: sparkTex,
    color: '#FFD97D',
    size: 0.13,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Points(ascGeo, ascMat));

  // Branche de fumee noire de L'Ancien s'elevant en spirale quand une Pierre est retiree
  const blackPts = [];
  for (let i = 0; i <= 26; i += 1) {
    const u = i / 26;
    blackPts.push(new THREE.Vector3(Math.sin(u * 3.2) * 0.45 * u, u * 4.6, Math.cos(u * 3.2) * 0.45 * u));
  }
  const blackUni = { uTime: { value: 0 }, uReveal: { value: 0 } };
  const blackMat = new THREE.ShaderMaterial({
    uniforms: blackUni,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform float uReveal; varying vec2 vUv;
      void main() {
        if (vUv.x > uReveal || uReveal <= 0.01) discard;
        float body = pow(sin(vUv.y * 3.14159), 1.2);
        float tip = smoothstep(uReveal, max(0.0, uReveal - 0.2), vUv.x);
        gl_FragColor = vec4(vec3(0.012, 0.008, 0.018), body * tip * 0.94);
      }
    `,
  });
  const blackBranch = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(blackPts), 36, 0.09, 10, false), blackMat);
  blackBranch.visible = false;
  group.add(blackBranch);

  return {
    group,
    radius,
    update(t, dt, splitAngle) {
      ringUni.uTime.value = t;
      blackUni.uTime.value = t;
      mainTorus.rotation.z = t * 0.35;
      innerTorus.rotation.z = -t * 0.52;
      skyCrown.rotation.y = t * 0.22;

      const hasSplit = splitAngle !== null;
      ringUni.uDim.value = THREE.MathUtils.lerp(ringUni.uDim.value, hasSplit ? 0.42 : 1.0, Math.min(1, dt * 4));
      blackUni.uReveal.value = THREE.MathUtils.lerp(blackUni.uReveal.value, hasSplit ? 1.0 : 0.0, Math.min(1, dt * 3.5));
      blackBranch.visible = blackUni.uReveal.value > 0.02;
      if (hasSplit) {
        blackBranch.position.set(Math.cos(splitAngle) * radius, 0, Math.sin(splitAngle) * radius);
      }

      const arr = ascGeo.attributes.position.array;
      for (let i = 0; i < ascCount; i += 1) {
        ascSeed[i] = (ascSeed[i] + dt * (0.12 + (i % 5) * 0.03)) % 1;
        const h = ascSeed[i] * 7.8;
        const ang = (i / ascCount) * Math.PI * 2 + t * 0.38 + h * 0.18;
        const r = radius * (1.0 + h * 0.065);
        arr[i * 3] = Math.cos(ang) * r;
        arr[i * 3 + 1] = h;
        arr[i * 3 + 2] = Math.sin(ang) * r;
      }
      ascGeo.attributes.position.needsUpdate = true;
    },
  };
}

/**
 * @brief Initialise le monde 3D complet de « Minuit 2027 · Le Lac & Le Sanctuaire ».
 * @param {HTMLCanvasElement|null} canvas Canvas WebGL plein ecran.
 * @param {object} options Callbacks UI, chargement & audio.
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
  scene.background = new THREE.Color('#091D3E');
  scene.environment = buildCinematicNightEnv(THREE, pmrem);
  scene.fog = new THREE.FogExp2('#0B2246', 0.013);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 260);
  camera.rotation.order = 'YXZ';
  camera.position.set(1.2, 1.95, 8.6);

  // Eclairages dynamiques (pilotables par le cycle Soleil couchant -> Lune montante !)
  const hemi = new THREE.HemisphereLight('#8EC0FF', '#0C1E3A', 0.78);
  const celestialLight = new THREE.DirectionalLight('#FFB86C', 1.35);
  celestialLight.position.set(12, 8, -38);
  const pineRim = new THREE.DirectionalLight('#66B8FF', 0.75);
  pineRim.position.set(-12, 10, -14);
  const sanctuaryWarm = new THREE.PointLight('#FFA844', 12.0, 22, 1.3);
  sanctuaryWarm.position.set(-3.8, 2.75, -6.0);
  const burstLight = new THREE.PointLight('#FFD06A', 0, 64, 1.1);
  burstLight.position.set(4, 11, -14);
  scene.add(hemi, celestialLight, pineRim, sanctuaryWarm, burstLight);

  const cloudTex = createSoftSprite('cloud');
  const sparkTex = createSoftSprite('spark');
  const petalTex = createSoftSprite('petal');
  const lanternTex = createSoftSprite('lantern');
  const celestialTex = createSoftSprite('celestial');
  const isMobileInit = window.innerWidth < 640;

  // Dome celeste MieScattering (Soleil couchant ambre-rose a l'horizon -> Bleu saphir nocturne & Lune)
  const skyDomeUni = {
    uZenith: { value: new THREE.Color('#091B3A') },
    uHorizon: { value: new THREE.Color('#2B5D9E') },
    uSunsetGlow: { value: new THREE.Color('#FF8C42') },
    uSunsetWeight: { value: 0.65 },
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(145, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: skyDomeUni,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uSunsetGlow; uniform float uSunsetWeight;
        varying vec3 vPos;
        void main() {
          vec3 d = normalize(vPos);
          float h = clamp(d.y * 1.65, 0.0, 1.0);
          vec3 baseSky = mix(uHorizon, uZenith, pow(h, 0.72));
          float sunAzimuth = exp(-pow((d.x - 0.18) * 2.2, 2.0)) * exp(-max(0.0, d.y) * 5.2);
          vec3 col = baseSky + uSunsetGlow * sunAzimuth * uSunsetWeight * 0.85;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  scene.add(skyDome);

  // Disque du Soleil couchant & Disque de la Lune montante derriere les montagnes alpines
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: celestialTex, color: '#FFB156', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sunSprite.scale.set(14, 14, 1);
  const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: celestialTex, color: '#DCEBFF', transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  moonSprite.scale.set(8.5, 8.5, 1);
  scene.add(sunSprite, moonSprite);

  // Lac alpin bleu optique & interactif
  const lakeCount = isMobileInit ? 9 : 14;
  const alpineLake = createOpticalBlueLakeMesh(lakeCount);
  scene.add(alpineLake.mesh);
  const lakeHitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.14);
  const wakeSlots = Array.from({ length: 8 }, () => ({ x: 999, z: 999, age: 99, strength: 0 }));
  let wakeCursor = 0;
  let lastWakeTime = 0;

  // Etoiles (s'allument au fur et a mesure que le Soleil descend et laisse place a la Lune)
  const starCount = isMobileInit ? 550 : 1300;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const r = 58 + Math.random() * 64;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = Math.abs(r * Math.cos(ph)) * 0.84 + 3.0;
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#F0F6FF', size: 0.30, transparent: true, opacity: 0.55 });
  scene.add(new THREE.Points(starGeo, starMat));

  // Nuages 3D volumetriques
  const clouds = [];
  const cloudMatBase = new THREE.Color('#2E4F82');
  for (let i = 0; i < (isMobileInit ? 6 : 11); i += 1) {
    const cx = -12 + Math.random() * 38;
    const cy = 11.0 + Math.random() * 7.5;
    const cz = -18 - Math.random() * 20;
    for (let j = 0; j < 3; j += 1) {
      const mat = new THREE.SpriteMaterial({ map: cloudTex, color: cloudMatBase.clone(), transparent: true, opacity: 0.34, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      const sc = 9.0 + Math.random() * 7.0;
      sp.scale.set(sc * 1.5, sc * 0.7, 1);
      sp.position.set(cx + (Math.random() - 0.5) * 6, cy + (Math.random() - 0.5) * 1.6, cz);
      scene.add(sp);
      clouds.push({ sp, mat, vx: 0.22 + Math.random() * 0.38 });
    }
  }

  // Ponton de la rive opposee + 2 silhouettes qui soufflent des voeux sur les lanternes !
  const ritualSpot = new THREE.Vector3(9.4, -0.14, -15.8);
  const ritualGroup = new THREE.Group();
  ritualGroup.position.copy(ritualSpot);
  ritualGroup.rotation.y = -0.38;
  const ritualGlow = new THREE.PointLight('#FFB24A', 9.0, 11, 1.4);
  ritualGlow.position.set(0, 1.1, 0.4);
  ritualGroup.add(ritualGlow);

  // Souffle d'or (particules chaudes soufflees par les 2 silhouettes vers l'eau)
  const breathCount = 36;
  const breathPos = new Float32Array(breathCount * 3);
  const breathSeed = Float32Array.from({ length: breathCount }, () => Math.random());
  const breathGeo = new THREE.BufferGeometry();
  breathGeo.setAttribute('position', new THREE.BufferAttribute(breathPos, 3));
  const breathPoints = new THREE.Points(breathGeo, new THREE.PointsMaterial({
    map: sparkTex, color: '#FFE39E', size: 0.16, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  ritualGroup.add(breathPoints);
  ritualGroup.traverse((o) => { o.userData = { isShoreRitual: true }; });
  scene.add(ritualGroup);

  // Lanternes du lac :
  // - Index 0..4 : les 5 LANTERNES MUSICALES du premier plan (liees aux 5 pistes M4A !)
  // - Index 5..N : les lanternes deposees par les 2 silhouettes depuis la rive opposee et qui avancent vers nous !
  const waterLanternGroup = new THREE.Group();
  const waterLanterns = [];
  const musicTrackCount = 5;
  for (let i = 0; i < lakeCount; i += 1) {
    const isMusical = i < musicTrackCount;
    const holder = new THREE.Group();
    const fallback = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.14, 0.32, 8),
      new THREE.MeshBasicMaterial({ color: '#FFC864' }),
    );
    fallback.name = 'Fallback_Body';
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: lanternTex,
      color: isMusical ? '#FFD068' : '#FFB246',
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    halo.scale.set(1.6, 1.6, 1);
    holder.add(fallback, halo);
    holder.traverse((o) => {
      o.userData = { lakeLanternIdx: i, musicTrackIdx: isMusical ? i : -1 };
    });

    if (isMusical) {
      // Discret arc musical au premier plan sur l'eau bleue (faciles a cliquer !)
      const lx = 0.6 + i * 2.15;
      const lz = -2.4 - (i % 2) * 1.35;
      holder.position.set(lx, -0.12, lz);
    } else {
      // Partent du ponton des 2 silhouettes sur l'autre rive et avancent vers nous sur l'eau !
      const prog = (i - musicTrackCount) / Math.max(1, lakeCount - musicTrackCount);
      const lx = THREE.MathUtils.lerp(ritualSpot.x, 1.5 + (i % 4) * 3.1, prog);
      const lz = THREE.MathUtils.lerp(ritualSpot.z + 0.6, -3.5, prog);
      holder.position.set(lx, -0.12, lz);
    }

    waterLanternGroup.add(holder);
    waterLanterns.push({
      holder,
      halo,
      isMusical,
      musicTrackIdx: isMusical ? i : -1,
      baseX: holder.position.x,
      baseZ: holder.position.z,
      targetX: 1.0 + ((i * 2.7) % 11.0),
      progress: isMusical ? 0 : ((i - musicTrackCount) / Math.max(1, lakeCount - musicTrackCount)),
      speed: 0.028 + (i % 4) * 0.008,
      onWater: true,
      rippleStrength: isMusical ? 0.85 : 0.7,
      phase: Math.random() * Math.PI * 2,
    });
  }
  scene.add(waterLanternGroup);

  // Lanternes suspendues sous le sanctuaire bois
  const hangingSpots = [
    [-5.65, 3.32, -5.1],
    [-2.55, 3.34, -5.9],
    [-1.95, 3.32, -5.1],
    [-5.25, 3.28, -6.9],
    [-2.35, 3.28, -6.9],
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

  // CERCLE HORIZONTAL ROTATIF DES 6 PIERRES D'INFINI 1:1 + RAYONS VERS LE CIEL
  const sanctuaryCore = new THREE.Group();
  sanctuaryCore.position.set(-3.8, 2.02, -6.05);
  sanctuaryCore.visible = false;
  const stoneCircle = createHorizontalStoneCircle(sparkTex);
  sanctuaryCore.add(stoneCircle.group);

  const stoneDefs = [
    { id: 'card-space', slug: 'espace', color: '#2998FF' },
    { id: 'card-mind', slug: 'esprit', color: '#FFD22E' },
    { id: 'card-reality', slug: 'realite', color: '#FF2E4C' },
    { id: 'card-power', slug: 'pouvoir', color: '#A845FF' },
    { id: 'card-time', slug: 'temps', color: '#1CF06A' },
    { id: 'card-soul', slug: 'ame', color: '#FF7B1C' },
  ];
  const rayGeo = new THREE.CylinderGeometry(0.008, 0.045, 5.6, 8, 1, true);
  const stoneOrbs = stoneDefs.map((sd, i) => {
    const holder = new THREE.Group();
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(sd.color),
        emissive: new THREE.Color(sd.color),
        emissiveIntensity: 1.75,
        roughness: 0.12,
        metalness: 0.14,
      }),
    );
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sparkTex, color: sd.color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.scale.set(0.58, 0.58, 1);

    // Faisceau individuel qui monte de chaque Pierre vers le ciel !
    const skyRay = new THREE.Mesh(
      rayGeo,
      new THREE.MeshBasicMaterial({
        color: sd.color,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    skyRay.position.y = 2.85;

    crystal.userData = { stoneId: sd.id, stoneSlug: sd.slug };
    halo.userData = { stoneId: sd.id, stoneSlug: sd.slug };
    holder.userData = { stoneId: sd.id, stoneSlug: sd.slug };
    holder.add(crystal, halo, skyRay);
    sanctuaryCore.add(holder);
    return { id: sd.id, slug: sd.slug, baseAngle: (i / stoneDefs.length) * Math.PI * 2, currentAngle: 0, holder, crystal, halo, skyRay, index: i };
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
    map: sparkTex, color: '#E8F2FF', size: 0.15, transparent: true, opacity: 0.75, depthWrite: false,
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

  // Feux d'artifice 3D + trainees courbes
  const sparks = [];
  const sparkGeo = new THREE.BufferGeometry();
  const maxSparks = isMobileInit ? 800 : 1750;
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

  // --- GESTIONNAIRE DE CHARGEMENT REEL DES 7 GLBs ---
  const loadingMgr = new THREE.LoadingManager();
  loadingMgr.onProgress = (_url, loaded, total) => {
    if (total > 0) options.onLoadProgress?.(loaded / total);
  };
  loadingMgr.onLoad = () => {
    options.onReady?.();
  };
  const gltfLoader = new GLTFLoader(loadingMgr);

  // 1) Clairiere & Sanctuaire bois sur la rive gauche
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
        obj.material.envMapIntensity = 0.35;
        for (const k of ['map', 'normalMap', 'roughnessMap']) {
          if (obj.material[k]) {
            obj.material[k].anisotropy = maxAniso;
            obj.material[k].needsUpdate = true;
          }
        }
      }
    });
    scene.add(gltf.scene);
  });

  // 2) Nouveaux sapins boreaux PBR doux et plumeux (nordic-spruce-hq.glb)
  gltfLoader.load('/assets/nordic-spruce-hq.glb', (gltf) => {
    const tpl = gltf.scene;
    tpl.traverse((o) => {
      if (o.isMesh && o.material) {
        o.material.envMapIntensity = 0.22;
        for (const k of ['map', 'normalMap', 'roughnessMap']) {
          if (o.material[k]) o.material[k].anisotropy = maxAniso;
        }
      }
    });
    const forest = [
      [-11.2, -0.1, -2.4, 1.16, 0.3],
      [-9.8, -0.1, -7.2, 1.26, 1.4],
      [-12.0, -0.1, -10.4, 1.35, 2.2],
      [-7.6, -0.1, -12.6, 1.22, 0.8],
      [-3.8, -0.1, -13.6, 1.20, 1.9],
      [-0.8, -0.1, -12.8, 1.04, 2.7],
      [-11.6, -0.1, 2.6, 1.08, 1.1],
    ];
    for (const [px, py, pz, sc, ry] of forest) {
      const tr = tpl.clone(true);
      tr.position.set(px, py, pz);
      tr.scale.setScalar(sc);
      tr.rotation.y = ry;
      scene.add(tr);
    }
  });

  // 3) Montagnes alpines enneigees
  gltfLoader.load('/assets/alpine-mountains.glb', (gltf) => {
    gltf.scene.position.set(10.0, -0.35, -45.0);
    scene.add(gltf.scene);
  });

  // 4) Ponton & 2 silhouettes humaines accroupies qui soufflent un voeu sur l'autre rive !
  gltfLoader.load('/assets/shore-lantern-ritual.glb', (gltf) => {
    gltf.scene.scale.setScalar(1.32);
    gltf.scene.traverse((o) => { o.userData = { isShoreRitual: true }; });
    ritualGroup.add(gltf.scene);
  });

  // 5) Lanternes suspendues & Lanternes de lac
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
      cl.scale.setScalar(wl.isMusical ? 1.08 : 0.94);
      cl.traverse((o) => {
        o.userData = { lakeLanternIdx: idx, musicTrackIdx: wl.musicTrackIdx };
      });
      wl.holder.add(cl);
    });
  });

  // 6) Les 6 Pierres d'Infini 1:1 sculptees d'apres la photo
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
      if (orb) {
        orb.crystal.geometry = obj.geometry;
        if (obj.material) {
          orb.crystal.material = obj.material;
          orb.crystal.material.envMapIntensity = 1.15;
          if (orb.crystal.material.map) orb.crystal.material.map.anisotropy = maxAniso;
          if (orb.crystal.material.normalMap) orb.crystal.material.normalMap.anisotropy = maxAniso;
        }
      }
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
  let activeMusicIndex = 0;
  let musicPlaying = false;
  let twilightTarget = 0.25; // 0 = coucher de soleil dore, 1 = pleine nuit lunaire
  let twilightVal = 0.25;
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
  let lastFinalSec = 0;

  const setStoneRemoved = (stoneId) => {
    removedStoneId = stoneId || null;
  };

  /**
   * @brief Met a jour la lanterne musicale active pour la faire pulser en or chaud.
   * @param {number} idx Index de la piste [0..4].
   * @param {boolean} isPlaying True si la musique joue.
   */
  const setActiveMusicTrack = (idx, isPlaying = true) => {
    activeMusicIndex = idx;
    musicPlaying = Boolean(isPlaying);
  };

  /**
   * @brief Pilote la progression Soleil couchant -> Lune montante (0 = crepuscule solaire, 1 = minuit lunaire).
   * @param {number} u Ratio [0..1].
   */
  const setTwilightProgress = (u) => {
    twilightTarget = Math.max(0, Math.min(1, u));
  };

  /**
   * @brief Fait jaillir un scintillement dore montant vers le ciel depuis une position 3D (ex. lanterne musicale).
   * @param {THREE.Vector3} origin Position de depart.
   */
  const emitRisingSparkles = (origin) => {
    for (let i = 0; i < 28; i += 1) {
      if (sparks.length >= maxSparks) sparks.shift();
      sparks.push({
        x: origin.x + (Math.random() - 0.5) * 0.4,
        y: origin.y + 0.15,
        z: origin.z + (Math.random() - 0.5) * 0.4,
        vx: (Math.random() - 0.5) * 1.1,
        vy: 3.2 + Math.random() * 4.2,
        vz: (Math.random() - 0.5) * 1.1,
        r: 1.0,
        g: 0.84,
        b: 0.42,
        life: 0,
        maxLife: 1.25 + Math.random() * 0.7,
        antiGravity: true,
      });
    }
  };

  /**
   * @brief Depose une nouvelle lanterne de voeu personnel depuis les mains des 2 silhouettes et la fait glisser vers nous !
   * @param {string} wishText Voeu personnel saisi par l'utilisateur.
   */
  const releasePersonalWishLantern = (wishText) => {
    const slot = waterLanterns[musicTrackCount + Math.floor(Math.random() * Math.max(1, lakeCount - musicTrackCount))];
    if (slot) {
      slot.progress = 0.02;
      slot.rippleStrength = 1.9;
      slot.holder.position.set(ritualSpot.x, -0.12, ritualSpot.z + 0.6);
      emitRisingSparkles(slot.holder.position);
    }
    const clean = String(wishText || '').trim().slice(0, 56);
    if (clean) {
      launchCurvedFirework(5.2, 8.8, -13.0, '#FFD47A', 1.22, clean, ritualSpot.clone().add(new THREE.Vector3(0, 2.2, 0)));
    }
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

  /**
   * @brief Lance une fusee a trajectoire courbe : plonge/effleure d'abord le lac (avec sillage d'eau) avant de remonter haut dans le ciel !
   */
  const launchCurvedFirework = (tx, ty, tz, hex, power = 1.0, wishLabel = null, customStart = null) => {
    const color = hex || FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)];
    const mesh = new THREE.Mesh(rocketGeo, new THREE.MeshBasicMaterial({ color: '#FFF0C2' }));
    const start = customStart || new THREE.Vector3(tx + (Math.random() - 0.5) * 5.0, 3.6 + Math.random() * 2.2, tz + 4.5);
    // Point de controle bas qui frole le miroir du lac (plongee puis rebond majestueux vers le ciel !)
    const skim = new THREE.Vector3((start.x + tx) * 0.5, 0.18, (start.z + tz) * 0.5);
    const end = new THREE.Vector3(tx, ty, tz);
    mesh.position.copy(start);
    scene.add(mesh);
    rockets.push({
      mesh,
      start,
      skim,
      end,
      skimmedWake: false,
      t: 0,
      dur: 0.92 + Math.random() * 0.24,
      color,
      power,
      wishLabel,
    });
    sound?.playWhoosh();
  };

  const startFinalThree = () => {
    sound?.unlock();
    if (act === 'FINAL_THREE' || act === 'CELEBRATION') return;
    setTwilightProgress(1.0);
    if (reducedMotion) {
      startCelebration();
      return;
    }
    act = 'FINAL_THREE';
    actTime = 0;
    lastFinalSec = 4;
    options.onActChange?.('FINAL_THREE');
  };

  const startCelebration = () => {
    sound?.unlock();
    setTwilightProgress(1.0);
    act = 'CELEBRATION';
    actTime = 0;
    scheduled = [];
    sanctuaryCore.visible = false;
    removedStoneId = null;
    options.onActChange?.('CELEBRATION');
    sound?.playChime();
    releasePetals();
    options.onYearStroke?.('2026');

    scheduled.push({ at: 0.15, fn: () => explodeAt(new THREE.Vector3(3.2, 8.2, -13.5), '#FFD06A', 1.32, null) });
    scheduled.push({
      at: 2.05,
      fn: () => {
        options.onYearStroke?.('2027');
        explodeAt(new THREE.Vector3(3.2, 8.2, -13.5), '#66C4FF', 1.4, null);
      },
    });
    scheduled.push({ at: 4.1, fn: () => options.onYearStroke?.(null) });
    WISHES.slice(0, 5).forEach((wish, i) => {
      const tx = 1.0 + (i % 2 === 0 ? -4.2 : 6.4) + (i % 3) * 1.4;
      scheduled.push({
        at: 4.4 + i * 2.0,
        fn: () => launchCurvedFirework(tx, 9.0 + (i % 2) * 1.8, -14.0, wish.color, 1.1, wish.label),
      });
    });
    scheduled.push({
      at: 15.0,
      fn: () => {
        options.onYearStroke?.(null);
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
    options.onYearStroke?.(null);
    lookBiasYaw = -0.12;
    lookBiasPitch = 0.08;
    setTwilightProgress(0.28);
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

  const addWaterWakePoint = (wx, wz, strength = 1.0) => {
    const slot = wakeSlots[wakeCursor % wakeSlots.length];
    wakeCursor += 1;
    slot.x = wx;
    slot.z = wz;
    slot.age = 0.01;
    slot.strength = strength;
  };

  /**
   * @brief Oriente doucement le regard ET projette des ondes d'eau interactives (CursorDisplacement) quand la souris survole le lac !
   */
  const setPointerLook = (normX, normY, clientX, clientY) => {
    targetYaw = -normX * 0.54;
    targetPitch = -normY * 0.26;
    if (typeof clientX === 'number' && typeof clientY === 'number' && elapsed - lastWakeTime > 0.055) {
      ndc.x = (clientX / width) * 2 - 1;
      ndc.y = -(clientY / height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hit = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(lakeHitPlane, hit)) {
        if (hit.x > -2.0 && hit.x < 34 && hit.z < 4 && hit.z > -44) {
          lastWakeTime = elapsed;
          addWaterWakePoint(hit.x, hit.z, 0.95);
        }
      }
    }
  };

  const zoomBy = (deltaY) => {
    exploreZoomZ = Math.max(-2.2, Math.min(10.5, exploreZoomZ + deltaY * 0.0045));
  };

  const tapAt = (clientX, clientY, handlers = {}) => {
    sound?.unlock();
    const onStoneClick = typeof handlers === 'function' ? handlers : handlers.onStoneClick;
    const onMusicLanternClick = typeof handlers === 'object' ? handlers.onMusicLanternClick : null;
    const onShoreRitualClick = typeof handlers === 'object' ? handlers.onShoreRitualClick : null;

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

    // Clic sur les 2 silhouettes accroupies sur l'autre rive -> ouvre « Mon voeu pour 2027 » !
    const ritualHits = raycaster.intersectObjects(ritualGroup.children, true);
    if (ritualHits.length > 0 && onShoreRitualClick) {
      onShoreRitualClick();
      return;
    }

    // Clic sur une lanterne du lac (musicale 0..4 -> change de piste M4A + scintillement ; autre -> fusee courbe + voeu)
    const wlHits = raycaster.intersectObjects(waterLanternGroup.children, true);
    const wlFound = wlHits.find((h) => typeof h.object.userData?.lakeLanternIdx === 'number');
    if (wlFound) {
      const idx = wlFound.object.userData.lakeLanternIdx;
      const wl = waterLanterns[idx];
      wl.rippleStrength = 1.9;
      addWaterWakePoint(wl.holder.position.x, wl.holder.position.z, 1.4);
      emitRisingSparkles(wl.holder.position);
      if (wl.isMusical && onMusicLanternClick) {
        onMusicLanternClick(wl.musicTrackIdx);
      } else {
        const wish = WISHES[idx % WISHES.length];
        launchCurvedFirework(wl.holder.position.x, 9.0 + Math.random() * 2.5, wl.holder.position.z - 3, '#FFD06A', 1.15, wish.label, wl.holder.position.clone().add(new THREE.Vector3(0, 0.25, 0)));
      }
      return;
    }

    // Clic sur l'eau -> onde + fusee courbe qui plonge puis remonte !
    const waterHit = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(lakeHitPlane, waterHit) && waterHit.x > -1.8 && waterHit.z > -42) {
      addWaterWakePoint(waterHit.x, waterHit.z, 1.35);
      launchCurvedFirework(waterHit.x, 8.6 + Math.random() * 3.0, Math.min(-9, waterHit.z - 4), undefined, 1.05, null);
      return;
    }

    const dir = raycaster.ray.direction.clone();
    const hitPt = raycaster.ray.origin.clone().addScaledVector(dir, 17);
    launchCurvedFirework(hitPt.x, Math.max(6.5, hitPt.y), Math.min(-8, hitPt.z), undefined, 1.0, null);
  };

  const duskZenith = new THREE.Color('#132E5E');
  const nightZenith = new THREE.Color('#06122B');
  const duskHorizon = new THREE.Color('#D97848');
  const nightHorizon = new THREE.Color('#133B70');
  const sunGold = new THREE.Color('#FF9E44');
  const moonSilver = new THREE.Color('#B8D8FF');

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
    } else if (act === 'SANCTUARY' && !reducedMotion) {
      autoTimer += dt;
      if (autoTimer >= 4.2) {
        autoTimer = 0;
        launchCurvedFirework(2.0 + (Math.random() - 0.5) * 14, 9.5 + Math.random() * 4.0, -14.5, undefined, 0.9, null);
      }
    }

    // Cycle Soleil couchant -> Lune montante (MieScattering)
    twilightVal = THREE.MathUtils.lerp(twilightVal, twilightTarget, Math.min(1, dt * 1.4));
    const sunY = THREE.MathUtils.lerp(9.5, -5.5, twilightVal);
    const moonY = THREE.MathUtils.lerp(-4.0, 15.2, twilightVal);
    sunSprite.position.set(16.0, sunY, -62.0);
    sunSprite.material.opacity = Math.max(0, 1.0 - twilightVal * 1.15);
    moonSprite.position.set(22.0, moonY, -60.0);
    moonSprite.material.opacity = Math.max(0, (twilightVal - 0.25) * 1.25);
    starMat.opacity = 0.22 + twilightVal * 0.72;

    skyDomeUni.uZenith.value.copy(duskZenith).lerp(nightZenith, twilightVal);
    skyDomeUni.uHorizon.value.copy(duskHorizon).lerp(nightHorizon, twilightVal);
    skyDomeUni.uSunsetWeight.value = Math.max(0, 1.0 - twilightVal * 1.1);

    const isDarkVoid = Boolean(removedStoneId);
    const revealed = (act === 'SANCTUARY' || act === 'EXPLORE') ? 1 : (act === 'CELEBRATION' ? Math.min(0.65, actTime / 14) : 0.35);
    scene.fog.color.copy(skyDomeUni.uHorizon.value).multiplyScalar(isDarkVoid ? 0.12 : 0.45);
    sanctuaryWarm.intensity = THREE.MathUtils.lerp(sanctuaryWarm.intensity, isDarkVoid ? 1.2 : (8.0 + revealed * 30.0), dt * 2.4);
    hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, isDarkVoid ? 0.14 : (0.92 - twilightVal * 0.20), dt * 2.4);
    celestialLight.color.copy(sunGold).lerp(moonSilver, twilightVal);
    celestialLight.position.set(THREE.MathUtils.lerp(16, 22, twilightVal), Math.max(3.5, Math.max(sunY, moonY)), -55);

    const goalPos = act === 'EXPLORE'
      ? new THREE.Vector3(-1.6, 1.95, exploreZoomZ)
      : (act === 'SANCTUARY' ? new THREE.Vector3(-3.8, 2.25, -0.55) : new THREE.Vector3(1.15, 1.95, 8.2));
    camera.position.lerp(goalPos, Math.min(1, dt * 1.45));
    camYaw = THREE.MathUtils.lerp(camYaw, lookBiasYaw + targetYaw, Math.min(1, dt * 3.8));
    camPitch = THREE.MathUtils.lerp(camPitch, lookBiasPitch + targetPitch, Math.min(1, dt * 3.8));
    camera.rotation.set(camPitch, camYaw, 0);

    // Mise a jour optique du lac bleu + sillages curseur
    alpineLake.uniforms.uTime.value = elapsed;
    alpineLake.uniforms.uCamPos.value.copy(camera.position);
    alpineLake.uniforms.uTwilight.value = twilightVal;
    alpineLake.uniforms.uSunDir.value.copy(celestialLight.position).normalize();
    alpineLake.uniforms.uSunColor.value.copy(celestialLight.color);
    alpineLake.uniforms.uSkyZenith.value.copy(skyDomeUni.uZenith.value);
    alpineLake.uniforms.uSkyHorizon.value.copy(skyDomeUni.uHorizon.value);
    alpineLake.uniforms.uBurstPower.value *= Math.pow(0.22, dt);
    alpineLake.uniforms.uDarkVoid.value = THREE.MathUtils.lerp(alpineLake.uniforms.uDarkVoid.value, isDarkVoid ? 1.0 : 0.0, Math.min(1, dt * 3));

    const uWakes = alpineLake.uniforms.uWake.value;
    for (let i = 0; i < wakeSlots.length; i += 1) {
      const wk = wakeSlots[i];
      if (wk.strength > 0.002) {
        wk.age += dt;
        wk.strength *= Math.pow(0.28, dt);
      } else {
        wk.strength = 0;
      }
      uWakes[i].set(wk.x, wk.z, wk.age, wk.strength);
    }

    // Souffle d'or des 2 silhouettes sur la rive opposee
    const bArr = breathGeo.attributes.position.array;
    for (let i = 0; i < breathCount; i += 1) {
      breathSeed[i] = (breathSeed[i] + dt * 0.42) % 1;
      const u = breathSeed[i];
      bArr[i * 3] = (i % 2 === 0 ? -0.45 : 0.45) + Math.sin(elapsed * 2 + i) * 0.12 * u;
      bArr[i * 3 + 1] = 0.85 - u * 0.52;
      bArr[i * 3 + 2] = 0.05 + u * 0.85;
    }
    breathGeo.attributes.position.needsUpdate = true;

    // Lanternes musicales (0..4) + Lanternes deposees par les silhouettes qui avancent de l'autre rive vers nous !
    const uLanterns = alpineLake.uniforms.uLanterns.value;
    for (let i = 0; i < waterLanterns.length; i += 1) {
      const wl = waterLanterns[i];
      if (act === 'FINAL_THREE') {
        wl.holder.position.y += (0.85 + (i % 3) * 0.25) * dt;
        wl.rippleStrength = 1.6;
      } else if (wl.isMusical) {
        const isCurrentTrack = musicPlaying && wl.musicTrackIdx === activeMusicIndex;
        const bob = reducedMotion ? 0 : Math.sin(elapsed * 2.1 + wl.phase) * 0.022;
        wl.holder.position.y = THREE.MathUtils.lerp(wl.holder.position.y, -0.12 + bob, Math.min(1, dt * 4));
        wl.holder.position.x = wl.baseX + (reducedMotion ? 0 : Math.sin(elapsed * 0.55 + wl.phase) * 0.12);
        const pulse = (isCurrentTrack && !reducedMotion) ? (1.35 + 0.32 * Math.sin(elapsed * 4.6)) : (isCurrentTrack ? 1.35 : 0.92);
        wl.halo.scale.set(1.55 * pulse, 1.55 * pulse, 1);
        wl.rippleStrength = isCurrentTrack ? 1.45 : Math.max(0.55, wl.rippleStrength * Math.pow(0.65, dt));
      } else {
        wl.progress += wl.speed * dt;
        if (wl.progress >= 1.0) {
          wl.progress = 0.0;
          wl.targetX = 0.8 + Math.random() * 12.5;
        }
        const px = THREE.MathUtils.lerp(ritualSpot.x, wl.targetX, wl.progress) + Math.sin(elapsed * 0.7 + wl.phase) * 0.25;
        const pz = THREE.MathUtils.lerp(ritualSpot.z + 0.6, -2.6, wl.progress);
        wl.holder.position.set(px, -0.12 + Math.sin(elapsed * 1.8 + wl.phase) * 0.02, pz);
        wl.rippleStrength = Math.max(0.45, wl.rippleStrength * Math.pow(0.65, dt));
      }
      uLanterns[i].set(wl.holder.position.x, wl.holder.position.y, wl.holder.position.z, wl.rippleStrength);
    }

    for (const hl of hangingLanterns) {
      hl.group.rotation.z = Math.sin(elapsed * 0.9 + hl.phase) * 0.042;
    }

    // Cercle horizontal rotatif des 6 Pierres + faisceaux montants vers le ciel !
    if (sanctuaryCore.visible) {
      let splitAngle = null;
      for (const s of stoneOrbs) {
        s.currentAngle = s.baseAngle + (reducedMotion ? 0 : elapsed * 0.44);
        const isRem = removedStoneId === s.id;
        if (isRem) splitAngle = s.currentAngle;
        const r = stoneCircle.radius;
        const bobY = reducedMotion ? 0 : Math.sin(elapsed * 2.0 + s.index) * 0.06;
        const targetPos = isRem
          ? new THREE.Vector3(0, 0.52, 0.35)
          : new THREE.Vector3(Math.cos(s.currentAngle) * r, bobY, Math.sin(s.currentAngle) * r);
        s.holder.position.lerp(targetPos, Math.min(1, dt * 5.2));
        s.crystal.rotation.set(0, elapsed * 1.2 + s.index, 0);
        s.crystal.scale.setScalar(isRem ? 1.45 : 1.08);
        s.skyRay.material.opacity = isDarkVoid ? (isRem ? 0.48 : 0.04) : (0.20 + 0.08 * Math.sin(elapsed * 3.1 + s.index));
      }
      stoneCircle.update(elapsed, dt, splitAngle);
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
      const snowTimeScale = act === 'FINAL_THREE' ? 0.04 : 1.0;
      const sArr = snowGeo.attributes.position.array;
      for (let i = 0; i < snowCount; i += 1) {
        sArr[i * 3 + 1] -= snowVel[i] * dt * snowTimeScale;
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

    // Fusees a trajectoire quadratique courbe (plongent effleurer le lac puis remontent exploser au ciel !)
    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      const rk = rockets[i];
      rk.t += dt;
      const u = Math.min(1, rk.t / rk.dur);
      const inv = 1 - u;
      const px = inv * inv * rk.start.x + 2 * inv * u * rk.skim.x + u * u * rk.end.x;
      const py = inv * inv * rk.start.y + 2 * inv * u * rk.skim.y + u * u * rk.end.y;
      const pz = inv * inv * rk.start.z + 2 * inv * u * rk.skim.z + u * u * rk.end.z;
      rk.mesh.position.set(px, py, pz);

      if (!rk.skimmedWake && u >= 0.36) {
        rk.skimmedWake = true;
        addWaterWakePoint(px, pz, 1.3);
      }
      if (sparks.length < maxSparks) {
        sparks.push({
          x: px, y: py, z: pz,
          vx: (Math.random() - 0.5) * 0.4,
          vy: (Math.random() - 0.5) * 0.4,
          vz: (Math.random() - 0.5) * 0.4,
          r: 1.0, g: 0.86, b: 0.52,
          life: 0, maxLife: 0.32,
        });
      }
      if (u >= 1) {
        scene.remove(rk.mesh);
        explodeAt(rk.end.clone(), rk.color, rk.power, rk.wishLabel);
        rockets.splice(i, 1);
      }
    }

    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const sp = sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) { sparks.splice(i, 1); continue; }
      sp.vx *= Math.pow(0.28, dt);
      sp.vy = sp.antiGravity ? (sp.vy * Math.pow(0.55, dt)) : (sp.vy * Math.pow(0.32, dt) - 3.6 * dt);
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
    startFinalThree,
    startCelebration,
    enterExplore,
    replay,
    tapAt,
    zoomBy,
    setPointerLook,
    setStoneRemoved,
    setActiveMusicTrack,
    setTwilightProgress,
    releasePersonalWishLantern,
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
