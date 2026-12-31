/**
 * @file scene-3d-2027.js
 * @brief Scene 3D Three.js + GLSL optique v18 « Minuit 2027 · Le Lac & Le Sanctuaire » :
 *        - Eau bleue alpine FBM multi-octave sans rayures paralleles (FresnelSchlick, SubsurfaceScattering bleu saphir,
 *          reflets dores brises des lanternes et CursorDisplacement interactif a 8 sillages sous le curseur),
 *        - Sapins boreaux botaniques a aiguilles alpha-cutout ultra-mates (zero coussins plastiques !),
 *        - Materiaux PBR mates (neige, bois, rochers, montagnes) + anneau montagneux 360° autour du lac,
 *        - Rassemblement chaleureux au loin au pied des montagnes (silhouettes humaines a l'echelle),
 *        - 7 lanternes musicales bien cadrees loin des bords, liees aux 7 vraies pistes M4A,
 *        - Vue libre 360° (rotation.order = 'YXZ') au glisser souris/doigt + parallaxe douce,
 *        - Cercle horizontal rotatif des 6 Pierres d'Infini 1:1 + faisceaux celestes montants.
 */

import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { WISHES, FIREWORK_PALETTE } from './config.js';
import { buildCinematicNightEnv } from './bifrost-shaders.js';

/**
 * @brief Genere une texture Canvas procedurale (nuage, etincelle, petale, halo lanterne, astre).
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
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.44)');
      grad.addColorStop(0.45, 'rgba(182, 212, 255, 0.18)');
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
 * @brief Genere une texture botanique alpha-cutout d'un rameau d'epicea (fines aiguilles + givre mat).
 * @return {THREE.CanvasTexture} Texture transparente d'aiguilles.
 */
function createPineFrondTexture() {
  const S = 256;
  const cvs = document.createElement('canvas');
  cvs.width = S;
  cvs.height = S;
  const ctx = cvs.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  // Tige centrale boisee
  ctx.strokeStyle = '#332418';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(S * 0.5, S * 0.98);
  ctx.quadraticCurveTo(S * 0.51, S * 0.5, S * 0.5, S * 0.08);
  ctx.stroke();

  const colors = ['#0d2018', '#132c21', '#1a3a2b', '#224735', '#153124'];
  let seed = 4219;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Branches secondaires en chevrons + bouquets d'aiguilles fines
  for (let row = 0; row < 15; row += 1) {
    const u = row / 14;
    const baseY = S * (0.90 - u * 0.78);
    const span = S * (0.44 * Math.pow(1 - u * 0.78, 0.72) + 0.06);
    for (const side of [-1, 1]) {
      const tipX = S * 0.5 + side * span * (0.85 + rnd() * 0.2);
      const tipY = baseY - (14 + rnd() * 16) * (1 - u * 0.45);
      ctx.strokeStyle = '#291f16';
      ctx.lineWidth = 1.9 * (1 - u * 0.5);
      ctx.beginPath();
      ctx.moveTo(S * 0.5, baseY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      const needles = Math.round(14 + (1 - u) * 10);
      for (let n = 0; n < needles; n += 1) {
        const nu = n / Math.max(1, needles - 1);
        const ax = S * 0.5 + (tipX - S * 0.5) * nu;
        const ay = baseY + (tipY - baseY) * nu;
        for (const ns of [-1, 1]) {
          const nLen = (11 + rnd() * 13) * (1 - nu * 0.35) * (1 - u * 0.35);
          const ang = Math.atan2(tipY - baseY, tipX - S * 0.5) + ns * (0.55 + rnd() * 0.45);
          ctx.strokeStyle = colors[Math.floor(rnd() * colors.length)];
          ctx.lineWidth = 1.8 + rnd() * 1.1;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(ax + Math.cos(ang) * nLen, ay + Math.sin(ang) * nLen);
          ctx.stroke();

          // Fines touches de givre/neige poudreuse sur le dessus des aiguilles
          if (rnd() > 0.62 && nu < 0.78) {
            ctx.strokeStyle = `rgba(218, 232, 246, ${(0.38 + rnd() * 0.42).toFixed(2)})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(ax + Math.cos(ang) * (nLen * 0.3), ay + Math.sin(ang) * (nLen * 0.3));
            ctx.lineTo(ax + Math.cos(ang) * (nLen * 0.85), ay + Math.sin(ang) * (nLen * 0.85));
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
 * @brief Construit un epicea boreal botanique ultra-mat a cartes d'aiguilles alpha-cutout (zero aspect plastique).
 * @param {THREE.Material} frondMat Materiau partage alpha-test des aiguilles.
 * @param {THREE.Material} barkMat Materiau ecorce mate.
 * @param {number} seed Graine deterministe.
 * @return {THREE.Group} Arbre pret a instancier.
 */
function buildBotanicalSpruce(frondMat, barkMat, seed) {
  let s = seed;
  const rnd = () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
  const group = new THREE.Group();
  const h = 6.2 + rnd() * 1.6;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.22, h, 8), barkMat);
  trunk.position.y = h * 0.5;
  group.add(trunk);

  const boughGeo = new THREE.PlaneGeometry(1.0, 1.0);
  boughGeo.translate(0, 0.46, 0);

  const tiers = 13;
  for (let t = 0; t < tiers; t += 1) {
    const u = t / (tiers - 1);
    const y = 0.85 + u * (h - 1.05);
    const reach = (2.15 * Math.pow(1 - u * 0.84, 0.78) + 0.34) * (0.9 + rnd() * 0.2);
    const count = Math.max(4, Math.round(9 - u * 4.5));
    const phase = t * 2.39996 + rnd() * 0.4;

    for (let k = 0; k < count; k += 1) {
      const ang = phase + (k / count) * Math.PI * 2 + (rnd() - 0.5) * 0.25;
      const bough = new THREE.Mesh(boughGeo, frondMat);
      bough.position.set(0, y, 0);
      bough.scale.set(reach * 0.92, reach, 1);
      // Plan incliné en éventail vers l'extérieur (naturellement retombant sous le poids de la neige)
      bough.rotation.order = 'YXZ';
      bough.rotation.y = ang;
      bough.rotation.x = Math.PI * 0.52 + (1 - u) * 0.16 + (rnd() - 0.5) * 0.12;
      bough.rotation.z = (rnd() - 0.5) * 0.18;
      group.add(bough);
    }
  }
  return group;
}

/**
 * @brief Cree un anneau 360° de montagnes alpines silhouettes pour que tourner la tete ne montre jamais de vide.
 * @return {THREE.Group} Horizon montagneux complet.
 */
function createAlpineHorizonRing() {
  const ring = new THREE.Group();
  const radius = 64;
  const segs = 96;
  const positions = [];
  const colors = [];
  const baseCol = new THREE.Color('#0a1830');
  const peakCol = new THREE.Color('#355178');
  const tmp = new THREE.Color();

  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    const ang = u * Math.PI * 2;
    const ridgeH = 8.5
      + Math.sin(ang * 5.0 + 0.4) * 5.2
      + Math.sin(ang * 11.0 - 1.2) * 3.1
      + Math.cos(ang * 19.0 + 2.3) * 1.4;
    const x = Math.cos(ang) * radius;
    const z = Math.sin(ang) * radius;
    positions.push(x, -1.6, z, x, ridgeH, z);
    tmp.copy(baseCol);
    colors.push(tmp.r, tmp.g, tmp.b);
    tmp.copy(baseCol).lerp(peakCol, Math.min(1, Math.max(0, (ridgeH - 5) / 13)));
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  const indices = [];
  for (let i = 0; i < segs; i += 1) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: true,
  });
  ring.add(new THREE.Mesh(geo, mat));
  return ring;
}

/**
 * @brief Cree le Lac Alpin Bleu optique FBM multi-octave (zero rayures paralleles, sillage souris organique).
 * @param {number} lanternCount Nombre de lanternes suivies (max 16).
 * @return {{mesh: THREE.Mesh, uniforms: Record<string, {value: any}>}} Plan d'eau circulaire.
 */
function createOpticalBlueLakeMesh(lanternCount) {
  const lanternVecs = Array.from({ length: 16 }, () => new THREE.Vector4(999, 99, 999, 0));
  const wakeVecs = Array.from({ length: 8 }, () => new THREE.Vector4(999, 999, 99, 0));

  const uniforms = {
    uTime: { value: 0 },
    uCamPos: { value: new THREE.Vector3() },
    uTwilight: { value: 0.35 },
    uSunDir: { value: new THREE.Vector3(0.25, 0.14, -0.95).normalize() },
    uSunColor: { value: new THREE.Color('#FF9E44') },
    uSkyZenith: { value: new THREE.Color('#091C3E') },
    uSkyHorizon: { value: new THREE.Color('#1F4E87') },
    uLanternCount: { value: Math.min(16, lanternCount) },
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

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float h = (vnoise(wp.xz * 0.28 + vec2(uTime * 0.14, -uTime * 0.11)) - 0.5) * 0.045;
        for (int i = 0; i < 8; i++) {
          vec4 wk = uWake[i];
          if (wk.w > 0.001) {
            float d = length(wp.xz - wk.xy);
            float radius = wk.z * 3.1;
            float band = exp(-pow((d - radius) * 2.2, 2.0));
            h += sin((d - radius) * 8.5) * band * wk.w * 0.065;
          }
        }
        wp.y += h;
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
      uniform vec4 uLanterns[16];
      uniform vec4 uWake[8];
      uniform vec3 uBurstPos;
      uniform vec3 uBurstColor;
      uniform float uBurstPower;
      uniform float uDarkVoid;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.53);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      // FBM 4 octaves avec rotation non-orthogonale : ZERO rayures paralleles !
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.04 + vec2(11.3, 7.1);
          a *= 0.5;
        }
        return v;
      }

      float waterHeight(vec2 p) {
        float t = uTime * 0.22;
        float h1 = fbm(p * 0.42 + vec2(t, -t * 0.72));
        float h2 = fbm(p * 0.95 + vec2(-t * 0.85, t * 0.65) + h1 * 0.65);
        return h1 * 0.58 + h2 * 0.42;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float eps = 0.22;
        float hc = waterHeight(p);
        float hx = waterHeight(p + vec2(eps, 0.0));
        float hz = waterHeight(p + vec2(0.0, eps));
        float distFade = clamp(1.0 - length(p - uCamPos.xz) / 56.0, 0.15, 1.0);
        float nx = (hc - hx) * 1.45 * distFade;
        float nz = (hc - hz) * 1.45 * distFade;

        float wakeFoam = 0.0;
        for (int i = 0; i < 8; i++) {
          vec4 wk = uWake[i];
          if (wk.w > 0.001) {
            vec2 diff = p - wk.xy;
            float d = length(diff) + 0.0001;
            float radius = wk.z * 3.1;
            float ring = exp(-pow((d - radius) * 2.1, 2.0)) * wk.w;
            float slope = cos((d - radius) * 9.5) * ring * 0.28;
            nx += (diff.x / d) * slope;
            nz += (diff.y / d) * slope;
            wakeFoam += ring * (0.55 + 0.45 * sin((d - radius) * 10.5));
          }
        }

        vec3 N = normalize(vec3(-nx, 1.0, -nz));
        vec3 V = normalize(uCamPos - vWorldPos);
        float cosTheta = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = 0.025 + 0.975 * pow(1.0 - cosTheta, 4.2);

        // Corps d'eau alpin bleu profond naturel
        float distShore = smoothstep(-2.4, 8.5, vWorldPos.x);
        vec3 shallowBlue = mix(vec3(0.08, 0.30, 0.50), vec3(0.05, 0.21, 0.40), uTwilight);
        vec3 deepBlue = mix(vec3(0.03, 0.12, 0.27), vec3(0.02, 0.08, 0.20), uTwilight);
        vec3 waterBody = mix(shallowBlue, deepBlue, distShore);

        // Reflet doux du ciel & des astres
        vec3 R = reflect(-V, N);
        float skyGrad = clamp(R.y * 1.45 + 0.1, 0.0, 1.0);
        vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, pow(skyGrad, 0.78));

        vec3 H = normalize(uSunDir + V);
        float specSharp = pow(max(0.0, dot(N, H)), 120.0);
        float specSoft = pow(max(0.0, dot(N, H)), 18.0);
        vec3 celestialGlint = uSunColor * (specSharp * 0.92 + specSoft * 0.18);

        // Reflets brises organiques des lanternes (plus jamais d'ondes artificielles rigides)
        vec3 lanternGlow = vec3(0.0);
        for (int i = 0; i < 16; i++) {
          if (i >= uLanternCount) break;
          vec4 L = uLanterns[i];
          vec2 jitter = vec2((hc - 0.5) * 0.9, (hx - 0.5) * 0.5);
          float dx = (p.x - L.x) + N.x * 1.05 + jitter.x * 0.35;
          float dz = (p.y - L.z) + jitter.y * 0.2;
          float stretchZ = dz > -0.5 ? dz * 0.28 : dz * 0.65;
          float colDist = sqrt(dx * dx * 3.1 + stretchZ * stretchZ * 0.55);
          float hAtten = exp(-max(0.0, L.y + 0.14) * 0.42);
          float shimmer = 0.62 + 0.38 * fbm(vec2(p.x * 1.5, p.y * 2.4 - uTime * 0.9 + float(i)));
          float streak = exp(-colDist * 2.05) * hAtten * shimmer * max(0.38, L.w);
          lanternGlow += vec3(1.0, 0.69, 0.26) * streak * 0.95;
        }

        vec3 cursorGlow = vec3(0.38, 0.78, 1.0) * clamp(wakeFoam, 0.0, 1.1) * 0.48;

        float bDx = (p.x - uBurstPos.x) * 0.15 + N.x * 0.45;
        float bDz = (p.y - uBurstPos.z) * 0.08;
        vec3 fireworkRefl = uBurstColor * exp(-(bDx * bDx + bDz * bDz) * 1.55) * uBurstPower * 0.78;

        vec3 surfaceCol = mix(waterBody, skyRefl, clamp(fresnel * 0.72 + 0.14, 0.0, 0.84))
                        + celestialGlint + lanternGlow + cursorGlow + fireworkRefl;

        // Fondu doux en bordure de rive gauche et vers l'horizon lointain
        float shoreAlpha = smoothstep(-2.4, -0.5, vWorldPos.x);
        float edgeFade = 1.0 - smoothstep(46.0, 64.0, length(vWorldPos.xz - vec2(4.0, -14.0)));
        surfaceCol *= (1.0 - uDarkVoid * 0.82);

        gl_FragColor = vec4(surfaceCol, clamp(shoreAlpha * edgeFade * 0.96, 0.0, 1.0));
      }
    `,
  });

  const geo = new THREE.CircleGeometry(64, 96);
  geo.rotateX(-Math.PI * 0.5);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(4.0, -0.14, -14.0);
  return { mesh, uniforms };
}

/**
 * @brief Cree un rassemblement humain lointain chaleureux au pied des montagnes (remplace les 2 gros cones proches).
 * @param {THREE.CanvasTexture} lanternTex Halo chaud.
 * @param {THREE.CanvasTexture} sparkTex Etincelles.
 * @return {THREE.Group} Village/clairiere illuminee au loin.
 */
function createDistantGathering(lanternTex, sparkTex) {
  const group = new THREE.Group();
  const silMat = new THREE.MeshBasicMaterial({ color: '#0b1220' });
  const warmMat = new THREE.MeshBasicMaterial({ color: '#ffcb74' });

  // Petit abri/promenade eclairee au loin + feu chaleureux
  const fireHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: lanternTex, color: '#FF9E3A', transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  fireHalo.scale.set(9.5, 5.2, 1);
  fireHalo.position.set(0, 1.8, 0);
  group.add(fireHalo);

  // Guirlande de points lumineux chaleureux sur la berge lointaine
  const strPts = [];
  for (let i = 0; i < 16; i += 1) {
    const u = i / 15;
    strPts.push((u - 0.5) * 14.0, 1.65 + Math.sin(u * Math.PI * 3) * 0.25, -1.2 + Math.cos(u * 2.2) * 0.6);
  }
  const strGeo = new THREE.BufferGeometry();
  strGeo.setAttribute('position', new THREE.Float32BufferAttribute(strPts, 3));
  group.add(new THREE.Points(strGeo, new THREE.PointsMaterial({
    map: sparkTex, color: '#FFD68A', size: 0.65, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false,
  })));

  // 12 silhouettes humaines a echelle reelle (~1.7m) reunies face au ciel et au lac
  for (let i = 0; i < 12; i += 1) {
    const p = new THREE.Group();
    const angle = (i / 11 - 0.5) * 2.1;
    p.position.set(Math.sin(angle) * 5.2 + (i % 2 === 0 ? 0.3 : -0.4), 0, Math.cos(angle) * 1.8);
    const scaleH = 0.88 + (i % 4) * 0.08;
    const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 1.25 * scaleH, 7), silMat);
    coat.position.y = 0.62 * scaleH;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145 * scaleH, 8, 6), silMat);
    head.position.y = 1.40 * scaleH;
    p.add(coat, head);
    if (i % 3 === 0) {
      const miniLantern = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.20, 0.14), warmMat);
      miniLantern.position.set(0.24, 0.86 * scaleH, 0.18);
      p.add(miniLantern);
    }
    group.add(p);
  }

  // Petit promontoire sombre au bord de l'eau lointaine
  const shoreLine = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.45, 5.5), silMat);
  shoreLine.position.set(0, -0.05, 0.2);
  group.add(shoreLine);

  group.position.set(13.5, -0.06, -37.5);
  group.rotation.y = -0.34;
  return group;
}

/**
 * @brief Cree le Cercle Horizontal Rotatif des 6 Pierres d'Infini + faisceaux celestes + branche noire.
 * @param {THREE.CanvasTexture} sparkTex Texture de particule.
 * @return {{group: THREE.Group, radius: number, update: (t: number, dt: number, splitAngle: number|null) => void}} Anneau horizontal.
 */
function createHorizontalStoneCircle(sparkTex) {
  const group = new THREE.Group();
  const radius = 1.22;

  const ringUni = { uTime: { value: 0 }, uDim: { value: 1.0 } };
  const ringMat = new THREE.ShaderMaterial({
    uniforms: ringUni,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform float uDim; varying vec2 vUv;
      void main() {
        float flow = vUv.x * 24.0 - uTime * 3.4;
        float wisp = 0.55 + 0.45 * sin(flow + sin(vUv.y * 12.566 + uTime * 2.2) * 1.5);
        float core = pow(sin(vUv.y * 3.14159), 1.5);
        vec3 col = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.86, 0.44), core * wisp);
        gl_FragColor = vec4(col * (0.9 + 0.6 * wisp) * uDim, core * 0.88 * uDim);
      }
    `,
  });

  const mainTorus = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.024, 12, 96), ringMat);
  mainTorus.rotation.x = Math.PI * 0.5;
  const innerTorus = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.78, 0.011, 10, 80), ringMat);
  innerTorus.rotation.x = Math.PI * 0.5;
  group.add(mainTorus, innerTorus);

  const skyCrownMat = new THREE.ShaderMaterial({
    uniforms: ringUni,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime; uniform float uDim; varying vec2 vUv;
      void main() {
        float tau = 6.2831853;
        float strands = pow(0.5 + 0.5 * sin(vUv.x * tau * 12.0 + sin(vUv.y * 7.0 - uTime * 3.2) * 1.6), 7.0);
        float pulse = 0.55 + 0.45 * sin(vUv.y * 14.0 - uTime * 5.2 + vUv.x * tau * 3.0);
        float vFade = smoothstep(0.0, 0.10, vUv.y) * pow(1.0 - vUv.y, 1.45);
        vec3 col = mix(vec3(1.0, 0.72, 0.24), vec3(0.45, 0.82, 1.0), vUv.y * 0.65);
        float alpha = strands * pulse * vFade * 0.48 * uDim;
        gl_FragColor = vec4(col * alpha * 1.75, alpha);
      }
    `,
  });
  const skyCrown = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.5, radius, 8.2, 64, 1, true), skyCrownMat);
  skyCrown.position.y = 4.1;
  group.add(skyCrown);

  const ascCount = 96;
  const ascPos = new Float32Array(ascCount * 3);
  const ascSeed = Float32Array.from({ length: ascCount }, () => Math.random());
  const ascGeo = new THREE.BufferGeometry();
  ascGeo.setAttribute('position', new THREE.BufferAttribute(ascPos, 3));
  group.add(new THREE.Points(ascGeo, new THREE.PointsMaterial({
    map: sparkTex, color: '#FFD97D', size: 0.12, transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false,
  })));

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
        const h = ascSeed[i] * 7.5;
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
 * @brief Initialise le monde 3D v18 de « Minuit 2027 · Le Lac & Le Sanctuaire ».
 * @param {HTMLCanvasElement|null} canvas Canvas WebGL plein ecran.
 * @param {object} options Callbacks UI, chargement, nombre de pistes musicales & audio.
 * @return {object|null} API de pilotage.
 */
export function createScene3D2027(canvas, options = {}) {
  if (!canvas) return null;
  const sound = options.sound || null;
  const reducedMotion = Boolean(options.reducedMotion);
  const musicTrackCount = Math.min(10, Math.max(1, Number(options.musicTrackCount) || 7));

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const pmrem = new THREE.PMREMGenerator(renderer);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#091B3A');
  scene.environment = buildCinematicNightEnv(THREE, pmrem);
  scene.fog = new THREE.FogExp2('#0B2042', 0.012);

  const camera = new THREE.PerspectiveCamera(54, 1, 0.1, 280);
  camera.rotation.order = 'YXZ';
  camera.position.set(0.45, 2.25, 10.8);

  const hemi = new THREE.HemisphereLight('#8EC0FF', '#0C1E3A', 0.72);
  const celestialLight = new THREE.DirectionalLight('#FFB86C', 1.15);
  celestialLight.position.set(12, 8, -38);
  const pineRim = new THREE.DirectionalLight('#66B8FF', 0.42);
  pineRim.position.set(-12, 10, -14);
  const sanctuaryWarm = new THREE.PointLight('#FFA844', 10.5, 20, 1.4);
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

  // Dome celeste MieScattering
  const skyDomeUni = {
    uZenith: { value: new THREE.Color('#091B3A') },
    uHorizon: { value: new THREE.Color('#2B5D9E') },
    uSunsetGlow: { value: new THREE.Color('#FF8C42') },
    uSunsetWeight: { value: 0.65 },
  };
  scene.add(new THREE.Mesh(
    new THREE.SphereGeometry(155, 32, 20),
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
          float sunAzimuth = exp(-pow((d.x - 0.16) * 2.2, 2.0)) * exp(-max(0.0, d.y) * 5.2);
          vec3 col = baseSky + uSunsetGlow * sunAzimuth * uSunsetWeight * 0.85;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  ));

  // Anneau montagneux 360° (empeche tout vide en tournant la tete)
  scene.add(createAlpineHorizonRing());

  // Soleil couchant & Lune montante
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: celestialTex, color: '#FFB156', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sunSprite.scale.set(14, 14, 1);
  const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: celestialTex, color: '#DCEBFF', transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  moonSprite.scale.set(8.5, 8.5, 1);
  scene.add(sunSprite, moonSprite);

  // Lac alpin bleu FBM optique circulaire
  const lakeCount = Math.max(musicTrackCount + 4, isMobileInit ? 11 : 15);
  const alpineLake = createOpticalBlueLakeMesh(lakeCount);
  scene.add(alpineLake.mesh);
  const lakeHitPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.14);
  const wakeSlots = Array.from({ length: 8 }, () => ({ x: 999, z: 999, age: 99, strength: 0 }));
  let wakeCursor = 0;
  let lastWakeTime = 0;

  // Etoiles 360°
  const starCount = isMobileInit ? 600 : 1400;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const r = 70 + Math.random() * 68;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = Math.abs(r * Math.cos(ph)) * 0.85 + 3.0;
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: '#F0F6FF', size: 0.30, transparent: true, opacity: 0.55 });
  scene.add(new THREE.Points(starGeo, starMat));

  // Nuages volumetriques doux
  const clouds = [];
  const cloudMatBase = new THREE.Color('#2E4F82');
  for (let i = 0; i < (isMobileInit ? 6 : 11); i += 1) {
    const cx = -18 + Math.random() * 44;
    const cy = 11.5 + Math.random() * 7.5;
    const cz = -20 - Math.random() * 24;
    for (let j = 0; j < 2; j += 1) {
      const mat = new THREE.SpriteMaterial({ map: cloudTex, color: cloudMatBase.clone(), transparent: true, opacity: 0.28, depthWrite: false });
      const sp = new THREE.Sprite(mat);
      const sc = 9.5 + Math.random() * 7.0;
      sp.scale.set(sc * 1.5, sc * 0.65, 1);
      sp.position.set(cx + (Math.random() - 0.5) * 6, cy + (Math.random() - 0.5) * 1.4, cz);
      scene.add(sp);
      clouds.push({ sp, mat, vx: 0.18 + Math.random() * 0.30 });
    }
  }

  // Sapins boreaux botaniques alpha-cutout ultra-mats (remplace definitivement les coussins plastiques !)
  const frondTex = createPineFrondTexture();
  const frondMat = new THREE.MeshStandardMaterial({
    map: frondTex,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.08,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    color: '#2c1f16',
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.06,
  });
  const forestSpecs = [
    [-10.4, -0.1, -2.6, 1.06, 101],
    [-9.4, -0.1, -7.8, 1.18, 202],
    [-12.6, -0.1, -11.2, 1.28, 303],
    [-7.6, -0.1, -13.4, 1.16, 404],
    [-3.6, -0.1, -14.8, 1.12, 505],
    [-0.2, -0.1, -14.2, 0.96, 606],
    [-11.8, -0.1, 3.8, 1.02, 707],
    [-6.2, -0.1, 14.8, 1.04, 808],
    [16.8, -0.1, 12.2, 1.10, 909],
  ];
  for (const [fx, fy, fz, sc, sd] of forestSpecs) {
    const tr = buildBotanicalSpruce(frondMat, barkMat, sd);
    tr.position.set(fx, fy, fz);
    tr.scale.setScalar(sc);
    scene.add(tr);
  }

  // Rassemblement chaleureux au loin au pied des montagnes (silhouettes humaines a l'echelle !)
  const ritualSpot = new THREE.Vector3(13.5, -0.06, -37.5);
  const ritualGroup = createDistantGathering(lanternTex, sparkTex);
  ritualGroup.traverse((o) => { o.userData = { isShoreRitual: true }; });
  scene.add(ritualGroup);

  // 7 Lanternes musicales en croissant bien centre loin des bords + lanternes derivant depuis le rassemblement lointain
  const waterLanternGroup = new THREE.Group();
  const waterLanterns = [];
  for (let i = 0; i < lakeCount; i += 1) {
    const isMusical = i < musicTrackCount;
    const holder = new THREE.Group();
    const fallback = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.13, 0.30, 8),
      new THREE.MeshBasicMaterial({ color: '#FFC864' }),
    );
    fallback.name = 'Fallback_Body';
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: lanternTex,
      color: isMusical ? '#FFD068' : '#FFB246',
      transparent: true,
      opacity: isMusical ? 0.86 : 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    halo.scale.set(isMusical ? 1.7 : 1.35, isMusical ? 1.7 : 1.35, 1);
    holder.add(fallback, halo);
    holder.traverse((o) => {
      o.userData = { lakeLanternIdx: i, musicTrackIdx: isMusical ? i : -1 };
    });

    if (isMusical) {
      // Croissant elegant bien visible au centre-droit du lac (loin des bords du cadre !)
      const frac = musicTrackCount > 1 ? i / (musicTrackCount - 1) : 0.5;
      const lx = -0.3 + frac * 7.8;
      const lz = -1.6 - Math.sin(frac * Math.PI) * 3.8;
      holder.position.set(lx, -0.12, lz);
    } else {
      const prog = (i - musicTrackCount) / Math.max(1, lakeCount - musicTrackCount);
      const lx = THREE.MathUtils.lerp(ritualSpot.x, 1.5 + (i % 4) * 2.8, prog);
      const lz = THREE.MathUtils.lerp(ritualSpot.z + 2.5, -6.5, prog);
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
      targetX: 0.8 + ((i * 2.3) % 8.8),
      progress: isMusical ? 0 : ((i - musicTrackCount) / Math.max(1, lakeCount - musicTrackCount)),
      speed: 0.018 + (i % 4) * 0.005,
      rippleStrength: isMusical ? 0.9 : 0.65,
      phase: Math.random() * Math.PI * 2,
    });
  }
  scene.add(waterLanternGroup);

  // Lanternes suspendues sous le sanctuaire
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
      map: lanternTex, color: '#FFB652', transparent: true, opacity: 0.68, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.scale.set(1.25, 1.25, 1);
    halo.position.y = -0.58;
    g.add(halo);
    scene.add(g);
    return { group: g, halo, phase: Math.random() * Math.PI * 2 };
  });

  // Cercle horizontal rotatif des 6 Pierres d'Infini 1:1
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
  const rayGeo = new THREE.CylinderGeometry(0.008, 0.042, 5.4, 8, 1, true);
  const stoneOrbs = stoneDefs.map((sd, i) => {
    const holder = new THREE.Group();
    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11, 0),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(sd.color),
        emissive: new THREE.Color(sd.color),
        emissiveIntensity: 1.65,
        roughness: 0.22,
        metalness: 0.14,
      }),
    );
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sparkTex, color: sd.color, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    halo.scale.set(0.54, 0.54, 1);

    const skyRay = new THREE.Mesh(
      rayGeo,
      new THREE.MeshBasicMaterial({
        color: sd.color,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    skyRay.position.y = 2.7;

    crystal.userData = { stoneId: sd.id, stoneSlug: sd.slug };
    halo.userData = { stoneId: sd.id, stoneSlug: sd.slug };
    holder.userData = { stoneId: sd.id, stoneSlug: sd.slug };
    holder.add(crystal, halo, skyRay);
    sanctuaryCore.add(holder);
    return { id: sd.id, slug: sd.slug, baseAngle: (i / stoneDefs.length) * Math.PI * 2, currentAngle: 0, holder, crystal, halo, skyRay, index: i };
  });
  scene.add(sanctuaryCore);

  // Neige & Petales 3D
  const snowCount = isMobileInit ? 200 : 420;
  const snowPos = new Float32Array(snowCount * 3);
  const snowVel = Float32Array.from({ length: snowCount }, () => 0.6 + Math.random() * 1.1);
  for (let i = 0; i < snowCount; i += 1) {
    snowPos[i * 3] = -18 + Math.random() * 42;
    snowPos[i * 3 + 1] = Math.random() * 16;
    snowPos[i * 3 + 2] = -22 + Math.random() * 34;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPoints = new THREE.Points(snowGeo, new THREE.PointsMaterial({
    map: sparkTex, color: '#E8F2FF', size: 0.14, transparent: true, opacity: 0.72, depthWrite: false,
  }));
  scene.add(snowPoints);

  const petalCount = isMobileInit ? 110 : 220;
  const petalPos = new Float32Array(petalCount * 3);
  const petalVel = new Float32Array(petalCount * 3);
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
  const petalMat = new THREE.PointsMaterial({
    map: petalTex, color: '#FFE3A8', size: 0.30, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  scene.add(new THREE.Points(petalGeo, petalMat));
  let petalsActive = false;

  // Feux d'artifice 3D
  const sparks = [];
  const sparkGeo = new THREE.BufferGeometry();
  const maxSparks = isMobileInit ? 760 : 1650;
  const spPos = new Float32Array(maxSparks * 3);
  const spCol = new Float32Array(maxSparks * 3);
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
  const sparkCloud = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    map: sparkTex, size: 0.34, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  sparkCloud.frustumCulled = false;
  scene.add(sparkCloud);

  const rockets = [];
  const rocketGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  // Chargement allege des GLB (plus besoin du gros nordic-spruce-hq.glb de 3.7 Mo !)
  const loadingMgr = new THREE.LoadingManager();
  loadingMgr.onProgress = (_url, loaded, total) => {
    if (total > 0) options.onLoadProgress?.(loaded / total);
  };
  loadingMgr.onLoad = () => {
    options.onReady?.();
  };
  const gltfLoader = new GLTFLoader(loadingMgr);

  const enforceMattePbr = (material) => {
    if (!material) return;
    material.envMapIntensity = 0.14;
    if (typeof material.roughness === 'number') {
      material.roughness = Math.max(0.88, material.roughness);
    }
    if (typeof material.metalness === 'number' && material.metalness < 0.5) {
      material.metalness = 0.0;
    }
    for (const k of ['map', 'normalMap', 'roughnessMap']) {
      if (material[k]) {
        material[k].anisotropy = maxAniso;
        material[k].needsUpdate = true;
      }
    }
  };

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
        enforceMattePbr(obj.material);
      }
    });
    scene.add(gltf.scene);
  });

  gltfLoader.load('/assets/alpine-mountains.glb', (gltf) => {
    gltf.scene.position.set(10.0, -0.35, -45.0);
    gltf.scene.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        enforceMattePbr(obj.material);
      }
    });
    scene.add(gltf.scene);
  });

  gltfLoader.load('/assets/lantern-3d.glb', (gltf) => {
    hangingLanterns.forEach((hl) => {
      const cl = gltf.scene.clone(true);
      cl.scale.setScalar(0.84);
      cl.position.y = -0.56;
      hl.group.add(cl);
    });
  });

  gltfLoader.load('/assets/lake-lantern.glb', (gltf) => {
    waterLanterns.forEach((wl, idx) => {
      const fb = wl.holder.getObjectByName('Fallback_Body');
      if (fb) fb.visible = false;
      const cl = gltf.scene.clone(true);
      cl.scale.setScalar(wl.isMusical ? 1.08 : 0.90);
      cl.traverse((o) => {
        o.userData = { lakeLanternIdx: idx, musicTrackIdx: wl.musicTrackIdx };
      });
      wl.holder.add(cl);
    });
  });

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
          orb.crystal.material.envMapIntensity = 0.85;
          if (orb.crystal.material.map) orb.crystal.material.map.anisotropy = maxAniso;
          if (orb.crystal.material.normalMap) orb.crystal.material.normalMap.anisotropy = maxAniso;
        }
      }
    });
  });

  // Etat global & camera libre 360°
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
  let twilightTarget = 0.28;
  let twilightVal = 0.28;
  let width = window.innerWidth;
  let height = window.innerHeight;

  let dragYaw = 0;
  let dragPitch = 0;
  let pointerYaw = 0;
  let pointerPitch = 0;
  let camYaw = 0.08;
  let camPitch = 0.05;
  let lookBiasYaw = 0.08;
  let lookBiasPitch = 0.05;
  let exploreZoomZ = 7.4;

  let burstColor = new THREE.Color('#FFD06A');
  let burstPower = 0;
  let scheduled = [];
  let autoTimer = 0;
  let lastFinalSec = 0;

  const setStoneRemoved = (stoneId) => {
    removedStoneId = stoneId || null;
  };

  const setActiveMusicTrack = (idx, isPlaying = true) => {
    activeMusicIndex = idx;
    musicPlaying = Boolean(isPlaying);
  };

  const setTwilightProgress = (u) => {
    twilightTarget = Math.max(0, Math.min(1, u));
  };

  /**
   * @brief Tourne librement la tete autour du lac 360° au glisser souris/tactile.
   * @param {number} dx Deplacement horizontal en pixels.
   * @param {number} dy Deplacement vertical en pixels.
   */
  const addDragLook = (dx, dy) => {
    dragYaw += dx * 0.0068;
    dragPitch = Math.max(-0.36, Math.min(0.68, dragPitch + dy * 0.0046));
  };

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
        r: 1.0, g: 0.84, b: 0.42,
        life: 0, maxLife: 1.25 + Math.random() * 0.7,
        antiGravity: true,
      });
    }
  };

  const releasePersonalWishLantern = (wishText) => {
    const slot = waterLanterns[musicTrackCount + Math.floor(Math.random() * Math.max(1, lakeCount - musicTrackCount))];
    if (slot) {
      slot.progress = 0.02;
      slot.rippleStrength = 1.9;
      slot.holder.position.set(ritualSpot.x, -0.12, ritualSpot.z + 2.5);
      emitRisingSparkles(slot.holder.position);
    }
    const clean = String(wishText || '').trim().slice(0, 56);
    if (clean) {
      launchCurvedFirework(6.2, 9.2, -16.0, '#FFD47A', 1.22, clean, ritualSpot.clone().add(new THREE.Vector3(0, 2.5, 0)));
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
    burstLight.intensity = 68 * power;
    alpineLake.uniforms.uBurstPos.value.copy(origin);
    alpineLake.uniforms.uBurstColor.value.copy(c);
    alpineLake.uniforms.uBurstPower.value = burstPower;
    sound?.playBurst(0.75 * power, power >= 1.25);

    if (act === 'CELEBRATION') {
      lookBiasYaw = Math.max(-0.32, Math.min(0.28, -(origin.x - 1.5) * 0.02));
      lookBiasPitch = Math.max(0.08, Math.min(0.32, (origin.y - 4.2) * 0.025));
    }

    const count = Math.round((isMobileInit ? 52 : 104) * power);
    for (let i = 0; i < count; i += 1) {
      if (sparks.length >= maxSparks) sparks.shift();
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const spd = (3.4 + Math.random() * 5.8) * power;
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

  const launchCurvedFirework = (tx, ty, tz, hex, power = 1.0, wishLabel = null, customStart = null) => {
    const color = hex || FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)];
    const mesh = new THREE.Mesh(rocketGeo, new THREE.MeshBasicMaterial({ color: '#FFF0C2' }));
    const start = customStart || new THREE.Vector3(tx + (Math.random() - 0.5) * 5.0, 3.6 + Math.random() * 2.2, tz + 4.5);
    const skim = new THREE.Vector3((start.x + tx) * 0.5, 0.18, (start.z + tz) * 0.5);
    const end = new THREE.Vector3(tx, ty, tz);
    mesh.position.copy(start);
    scene.add(mesh);
    rockets.push({
      mesh, start, skim, end, skimmedWake: false,
      t: 0, dur: 0.92 + Math.random() * 0.24, color, power, wishLabel,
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
    dragYaw = 0;
    dragPitch = 0;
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

    scheduled.push({ at: 0.15, fn: () => explodeAt(new THREE.Vector3(2.8, 8.6, -15.0), '#FFD06A', 1.32, null) });
    scheduled.push({
      at: 2.05,
      fn: () => {
        options.onYearStroke?.('2027');
        explodeAt(new THREE.Vector3(2.8, 8.6, -15.0), '#66C4FF', 1.4, null);
      },
    });
    scheduled.push({ at: 4.1, fn: () => options.onYearStroke?.(null) });
    WISHES.slice(0, 5).forEach((wish, i) => {
      const tx = 1.0 + (i % 2 === 0 ? -4.2 : 6.4) + (i % 3) * 1.4;
      scheduled.push({
        at: 4.4 + i * 2.0,
        fn: () => launchCurvedFirework(tx, 9.0 + (i % 2) * 1.8, -15.5, wish.color, 1.1, wish.label),
      });
    });
    scheduled.push({
      at: 15.0,
      fn: () => {
        options.onYearStroke?.(null);
        act = 'SANCTUARY';
        actTime = 0;
        dragYaw = 0;
        dragPitch = 0;
        lookBiasYaw = 0.0;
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
    exploreZoomZ = 7.4;
    options.onActChange?.('EXPLORE');
  };

  const replay = () => {
    scheduled = [];
    petalsActive = false;
    petalMat.opacity = 0;
    sanctuaryCore.visible = false;
    removedStoneId = null;
    options.onYearStroke?.(null);
    dragYaw = 0;
    dragPitch = 0;
    lookBiasYaw = 0.08;
    lookBiasPitch = 0.05;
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

  const setPointerLook = (normX, normY, clientX, clientY) => {
    pointerYaw = -normX * 0.14;
    pointerPitch = -normY * 0.07;
    if (typeof clientX === 'number' && typeof clientY === 'number' && elapsed - lastWakeTime > 0.06) {
      ndc.x = (clientX / width) * 2 - 1;
      ndc.y = -(clientY / height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hit = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(lakeHitPlane, hit)) {
        if (hit.x > -2.0 && hit.x < 34 && hit.z < 6 && hit.z > -48) {
          lastWakeTime = elapsed;
          addWaterWakePoint(hit.x, hit.z, 0.92);
        }
      }
    }
  };

  const zoomBy = (deltaY) => {
    exploreZoomZ = Math.max(0.4, Math.min(13.5, exploreZoomZ + deltaY * 0.0045));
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

    const ritualHits = raycaster.intersectObjects(ritualGroup.children, true);
    if (ritualHits.length > 0 && onShoreRitualClick) {
      onShoreRitualClick();
      return;
    }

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

    const waterHit = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(lakeHitPlane, waterHit) && waterHit.x > -1.8 && waterHit.z > -46) {
      addWaterWakePoint(waterHit.x, waterHit.z, 1.35);
      launchCurvedFirework(waterHit.x, 8.8 + Math.random() * 3.0, Math.min(-10, waterHit.z - 4), undefined, 1.05, null);
      return;
    }

    const dir = raycaster.ray.direction.clone();
    const hitPt = raycaster.ray.origin.clone().addScaledVector(dir, 18);
    launchCurvedFirework(hitPt.x, Math.max(6.5, hitPt.y), Math.min(-9, hitPt.z), undefined, 1.0, null);
  };

  const duskZenith = new THREE.Color('#132E5E');
  const nightZenith = new THREE.Color('#06122B');
  const duskHorizon = new THREE.Color('#D4774A');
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
      if (autoTimer >= 4.4) {
        autoTimer = 0;
        launchCurvedFirework(2.0 + (Math.random() - 0.5) * 14, 9.5 + Math.random() * 4.0, -15.5, undefined, 0.9, null);
      }
    }

    twilightVal = THREE.MathUtils.lerp(twilightVal, twilightTarget, Math.min(1, dt * 1.4));
    const sunY = THREE.MathUtils.lerp(9.5, -5.5, twilightVal);
    const moonY = THREE.MathUtils.lerp(-4.0, 15.2, twilightVal);
    sunSprite.position.set(16.0, sunY, -62.0);
    sunSprite.material.opacity = Math.max(0, 1.0 - twilightVal * 1.15);
    moonSprite.position.set(22.0, moonY, -60.0);
    moonSprite.material.opacity = Math.max(0, (twilightVal - 0.25) * 1.25);
    starMat.opacity = 0.24 + twilightVal * 0.72;

    skyDomeUni.uZenith.value.copy(duskZenith).lerp(nightZenith, twilightVal);
    skyDomeUni.uHorizon.value.copy(duskHorizon).lerp(nightHorizon, twilightVal);
    skyDomeUni.uSunsetWeight.value = Math.max(0, 1.0 - twilightVal * 1.1);

    const isDarkVoid = Boolean(removedStoneId);
    const revealed = (act === 'SANCTUARY' || act === 'EXPLORE') ? 1 : (act === 'CELEBRATION' ? Math.min(0.65, actTime / 14) : 0.35);
    scene.fog.color.copy(skyDomeUni.uHorizon.value).multiplyScalar(isDarkVoid ? 0.12 : 0.44);
    sanctuaryWarm.intensity = THREE.MathUtils.lerp(sanctuaryWarm.intensity, isDarkVoid ? 1.2 : (8.5 + revealed * 26.0), dt * 2.4);
    hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, isDarkVoid ? 0.14 : (0.86 - twilightVal * 0.22), dt * 2.4);
    celestialLight.color.copy(sunGold).lerp(moonSilver, twilightVal);
    celestialLight.position.set(THREE.MathUtils.lerp(16, 22, twilightVal), Math.max(3.5, Math.max(sunY, moonY)), -55);

    const goalPos = act === 'EXPLORE'
      ? new THREE.Vector3(-0.6, 2.05, exploreZoomZ)
      : (act === 'SANCTUARY' ? new THREE.Vector3(-3.8, 2.15, -0.2) : new THREE.Vector3(0.45, 2.25, 10.8));
    camera.position.lerp(goalPos, Math.min(1, dt * 1.45));
    camYaw = THREE.MathUtils.lerp(camYaw, lookBiasYaw + dragYaw + pointerYaw, Math.min(1, dt * 7.5));
    camPitch = THREE.MathUtils.lerp(camPitch, lookBiasPitch + dragPitch + pointerPitch, Math.min(1, dt * 7.5));
    camera.rotation.set(camPitch, camYaw, 0);

    // Eau FBM bleue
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

    // Lanternes musicales (0..musicTrackCount-1) + lanternes derivantes depuis le rassemblement lointain
    const uLanterns = alpineLake.uniforms.uLanterns.value;
    for (let i = 0; i < waterLanterns.length; i += 1) {
      const wl = waterLanterns[i];
      if (act === 'FINAL_THREE') {
        wl.holder.position.y += (0.85 + (i % 3) * 0.25) * dt;
        wl.rippleStrength = 1.6;
      } else if (wl.isMusical) {
        const isCurrentTrack = musicPlaying && wl.musicTrackIdx === activeMusicIndex;
        const bob = reducedMotion ? 0 : Math.sin(elapsed * 2.1 + wl.phase) * 0.02;
        wl.holder.position.y = THREE.MathUtils.lerp(wl.holder.position.y, -0.12 + bob, Math.min(1, dt * 4));
        wl.holder.position.x = wl.baseX + (reducedMotion ? 0 : Math.sin(elapsed * 0.5 + wl.phase) * 0.1);
        const pulse = (isCurrentTrack && !reducedMotion) ? (1.32 + 0.30 * Math.sin(elapsed * 4.5)) : (isCurrentTrack ? 1.32 : 0.90);
        wl.halo.scale.set(1.62 * pulse, 1.62 * pulse, 1);
        wl.rippleStrength = isCurrentTrack ? 1.4 : Math.max(0.5, wl.rippleStrength * Math.pow(0.65, dt));
      } else {
        wl.progress += wl.speed * dt;
        if (wl.progress >= 1.0) {
          wl.progress = 0.0;
          wl.targetX = 0.8 + Math.random() * 10.5;
        }
        const px = THREE.MathUtils.lerp(ritualSpot.x, wl.targetX, wl.progress) + Math.sin(elapsed * 0.7 + wl.phase) * 0.25;
        const pz = THREE.MathUtils.lerp(ritualSpot.z + 2.5, -5.8, wl.progress);
        wl.holder.position.set(px, -0.12 + Math.sin(elapsed * 1.8 + wl.phase) * 0.02, pz);
        wl.rippleStrength = Math.max(0.45, wl.rippleStrength * Math.pow(0.65, dt));
      }
      uLanterns[i].set(wl.holder.position.x, wl.holder.position.y, wl.holder.position.z, wl.rippleStrength);
    }

    for (const hl of hangingLanterns) {
      hl.group.rotation.z = Math.sin(elapsed * 0.9 + hl.phase) * 0.036;
    }

    if (sanctuaryCore.visible) {
      let splitAngle = null;
      for (const s of stoneOrbs) {
        s.currentAngle = s.baseAngle + (reducedMotion ? 0 : elapsed * 0.44);
        const isRem = removedStoneId === s.id;
        if (isRem) splitAngle = s.currentAngle;
        const r = stoneCircle.radius;
        const bobY = reducedMotion ? 0 : Math.sin(elapsed * 2.0 + s.index) * 0.05;
        const targetPos = isRem
          ? new THREE.Vector3(0, 0.52, 0.35)
          : new THREE.Vector3(Math.cos(s.currentAngle) * r, bobY, Math.sin(s.currentAngle) * r);
        s.holder.position.lerp(targetPos, Math.min(1, dt * 5.2));
        s.crystal.rotation.set(0, elapsed * 1.2 + s.index, 0);
        s.crystal.scale.setScalar(isRem ? 1.4 : 1.06);
        s.skyRay.material.opacity = isDarkVoid ? (isRem ? 0.48 : 0.04) : (0.18 + 0.08 * Math.sin(elapsed * 3.1 + s.index));
      }
      stoneCircle.update(elapsed, dt, splitAngle);
    }

    burstPower *= Math.pow(0.20, dt);
    burstLight.intensity *= Math.pow(0.18, dt);
    for (const c of clouds) {
      c.sp.position.x += c.vx * dt;
      if (c.sp.position.x > 34) c.sp.position.x = -22;
      c.mat.color.copy(cloudMatBase).lerp(burstColor, burstPower * 0.7);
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
    addDragLook,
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
