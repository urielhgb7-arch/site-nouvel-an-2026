/**
 * @file bifrost-shaders.js
 * @brief Shaders Three.js GLSL photorealistes :
 *        - Environnement HDR nocturne sur-mesure (zero tache blanche RoomEnvironment sur le bronze du Gant !),
 *        - Pont Arc-en-Ciel 3D cristallin biseaute + Flux Bifrost Thor: Ragnarok + Colonne verticale qui rentre dans le sol,
 *        - Eruption procedurale 3D Or/Bleu du Bifrost jaillissant du sol (zero image plate .webp),
 *        - Joyaux 3D facettes a coeur incandescent & arcs electriques pour le Gant de l'Infini.
 */

/**
 * @brief Construit une texture HDR PMREM nocturne sur-mesure (ciel bleu nuit, aurore emeraude/cyan, lueur chaude ambre du hangar)
 *        pour donner au bronze du Gant et a l'acier Uru des reflets metalliques riches sans aucune tache blanche surexposee !
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @param {import('../vendor/three/three.module.min.js').PMREMGenerator} pmrem Generateur PMREM.
 * @return {import('../vendor/three/three.module.min.js').Texture} Texture HDR d'environnement.
 */
export function buildCinematicNightEnv(THREE, pmrem) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#060C1C');

  const mkPanel = (color, intensity, pos, look, sx, sy) => {
    const c = new THREE.Color(color).multiplyScalar(intensity);
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(sx, sy),
      new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }),
    );
    m.position.set(pos[0], pos[1], pos[2]);
    m.lookAt(look[0], look[1], look[2]);
    envScene.add(m);
  };

  // Voute d'aurore boreale douce + reflets chauds de charpente/lanterne + contre-jour cyan Bifrost
  mkPanel('#26E6FF', 2.4, [-7, 7, 5], [0, 0, 0], 8, 5);
  mkPanel('#2BFF98', 1.8, [0, 10, -4], [0, 0, 0], 12, 6);
  mkPanel('#FFB048', 3.1, [6, 3.5, 6], [0, 0, 0], 7, 5);
  mkPanel('#FFD88A', 2.2, [-4, -2, 7], [0, 0, 0], 6, 4);
  mkPanel('#7A42FF', 1.5, [7, 6, -6], [0, 0, 0], 8, 5);

  const tex = pmrem.fromScene(envScene, 0.055).texture;
  return tex;
}

/**
 * @brief Hauteur exacte du terrain enneige Blender en coordonnees glTF Three.js (x_gltf = x_b, z_gltf = -y_b).
 * @param {number} wx Coordonnee X monde Three.js.
 * @param {number} wz Coordonnee Z monde Three.js.
 * @return {number} Hauteur Y exacte de la neige.
 */
export function sampleSnowHeightGltf(wx, wz) {
  const yb = -wz;
  const rSeal = Math.hypot(wx, yb - 0.5);
  const rHangar = Math.hypot(wx * 0.8, yb - 6.2);
  const flat = Math.max(Math.exp(-(rSeal * rSeal) / 42.0), Math.exp(-(rHangar * rHangar) / 36.0));
  const hills = 0.52 * Math.sin(wx * 0.24 + 0.4) * Math.cos(yb * 0.19)
    + 0.38 * Math.sin(wx * 0.14 - yb * 0.18)
    + 0.018 * Math.pow(Math.max(0.0, rSeal - 6.5), 1.42);
  const rear = Math.max(0.0, (yb - 10.5) * 0.08);
  return (hills + rear) * (1.0 - 0.92 * flat);
}

/**
 * @brief Cree le Pont Arc-en-Ciel 3D cristallin facette qui s'etend devant le joueur en vue 1re personne.
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @return {{mesh: import('../vendor/three/three.module.min.js').Group, update: (t: number, speed: number) => void}} Pont 3D.
 */
export function createRainbowBridgeMesh(THREE) {
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(3.8, 0.24, 128, 20, 1, 150);
  const uniforms = { uTime: { value: 0 }, uSpeed: { value: 1.0 } };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vNormalW;
      void main() {
        vUv = uv;
        vLocalPos = position;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uSpeed;
      varying vec2 vUv;
      varying vec3 vLocalPos;
      varying vec3 vNormalW;

      vec3 bifrostPrism(float t) {
        vec3 c0 = vec3(1.00, 0.80, 0.22);
        vec3 c1 = vec3(1.00, 0.94, 0.62);
        vec3 c2 = vec3(0.16, 0.72, 1.00);
        vec3 c3 = vec3(0.06, 0.42, 0.98);
        vec3 c4 = vec3(0.98, 0.68, 0.14);
        float s = fract(t) * 5.0;
        if (s < 1.0) return mix(c0, c1, s);
        if (s < 2.0) return mix(c1, c2, s - 1.0);
        if (s < 3.0) return mix(c2, c3, s - 2.0);
        if (s < 4.0) return mix(c3, c4, s - 3.0);
        return mix(c4, c0, s - 4.0);
      }

      void main() {
        float ux = vLocalPos.x / 1.9;
        float zNorm = (vLocalPos.z + 64.0) / 128.0;
        float flow = vLocalPos.z * 0.52 - uTime * (2.8 * uSpeed);

        float fA = abs(fract(ux * 1.7 + flow * 0.34) - 0.5);
        float fB = abs(fract(ux * 1.7 - flow * 0.34) - 0.5);
        float fC = abs(fract(ux * 3.4 + 0.25) - 0.5);
        float bevel = smoothstep(0.052, 0.005, min(min(fA, fB), fC * 0.85));
        float cellId = floor(ux * 3.4 + flow * 0.68) * 0.17 + floor(ux * 1.7 - flow * 0.68) * 0.23;

        vec3 specA = bifrostPrism(ux * 0.75 + cellId * 0.18 - uTime * 0.24);
        vec3 specB = bifrostPrism(ux * 1.35 - flow * 0.08 + 0.35);
        vec3 crystalBase = mix(vec3(0.04, 0.09, 0.19), specA, 0.64);

        float caustic = pow(0.5 + 0.5 * sin(ux * 15.0 + sin(flow * 1.3) * 2.2), 3.0);
        float surge = 0.55 + 0.45 * sin(flow * 2.0 - uTime * 5.2);
        vec3 col = crystalBase * (0.48 + 0.88 * caustic * surge) + specB * bevel * 0.96;

        float rail = smoothstep(0.76, 0.98, abs(ux));
        col += vec3(0.95, 0.99, 1.0) * (bevel * 0.35) + mix(vec3(0.32, 0.96, 1.0), vec3(1.0, 0.86, 0.52), rail) * rail * 1.25;

        if (abs(vNormalW.y) < 0.4) {
          col = bifrostPrism(flow * 0.15) * 1.3 + vec3(0.35, 0.85, 1.0) * 0.4;
        }

        float distFade = smoothstep(0.0, 0.10, zNorm) * smoothstep(1.0, 0.95, zNorm);
        float alpha = clamp((0.80 + 0.16 * bevel + 0.18 * rail) * distFade, 0.0, 0.98);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const deck = new THREE.Mesh(geo, mat);
  deck.position.set(0, -1.35, -48);
  group.add(deck);

  return {
    mesh: group,
    update(t, speed = 1.0) {
      uniforms.uTime.value = t;
      uniforms.uSpeed.value = speed;
    },
  };
}

/**
 * @brief Cree une couche cylindrique GLSL de flux plasma paralleles du Bifrost (Thor: Ragnarok).
 */
function buildRagnarokStreamCylinder(THREE, radius, freq, opacityMul) {
  const geo = new THREE.CylinderGeometry(radius, radius * 0.92, 136, 56, 1, true);
  geo.rotateX(Math.PI * 0.5);
  const uni = { uTime: { value: 0 }, uSpeed: { value: 1.0 }, uFreq: { value: freq }, uGain: { value: opacityMul } };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uSpeed;
      uniform float uFreq;
      uniform float uGain;
      varying vec2 vUv;

      float hash(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      vec3 ragnarokSpectrum(float t) {
        vec3 c0 = vec3(1.00, 0.82, 0.24);
        vec3 c1 = vec3(1.00, 0.95, 0.72);
        vec3 c2 = vec3(0.18, 0.76, 1.00);
        vec3 c3 = vec3(0.08, 0.44, 0.96);
        vec3 c4 = vec3(1.00, 0.68, 0.16);
        float s = fract(t) * 5.0;
        if (s < 1.0) return mix(c0, c1, s);
        if (s < 2.0) return mix(c1, c2, s - 1.0);
        if (s < 3.0) return mix(c2, c3, s - 2.0);
        if (s < 4.0) return mix(c3, c4, s - 3.0);
        return mix(c4, c0, s - 4.0);
      }

      void main() {
        float ang = vUv.x * uFreq;
        float zFlow = vUv.y * 2.8 - uTime * (2.25 * uSpeed);
        float n1 = noise(vec2(ang * 1.35, zFlow));
        float n2 = noise(vec2(ang * 3.8, zFlow * 1.9));
        float razor = pow(abs(sin(ang * 4.2 + n1 * 1.8)), 11.0);
        float sheet = pow(max(0.0, n1 * 0.68 + n2 * 0.32 - 0.16), 2.2);
        float sideWeight = 0.48 + 0.52 * abs(cos(vUv.x * 6.28318));
        float intensity = (sheet * 1.3 + razor * 1.7) * sideWeight * uGain;
        vec3 col = ragnarokSpectrum(vUv.x * 3.2 + n1 * 0.32);
        col = mix(col, vec3(1.0, 0.99, 0.95), clamp(razor * 0.55, 0.0, 0.68));
        float endFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
        gl_FragColor = vec4(col * intensity * endFade, clamp(intensity * endFade * 0.82, 0.0, 0.94));
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.z = -42;
  return { mesh, uni };
}

/**
 * @brief Cree les flux volumetriques multi-couches du Bifrost entourant le joueur a 360 degres.
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @param {boolean} isMobile Adapte la densite sur mobile.
 * @return {{group: import('../vendor/three/three.module.min.js').Group, update: (dt: number, t: number, speed: number) => void}} Flux Bifrost.
 */
export function createBifrostLightStreams(THREE, isMobile) {
  const group = new THREE.Group();
  const outerLayer = buildRagnarokStreamCylinder(THREE, 14.0, 34.0, 1.48);
  const innerLayer = buildRagnarokStreamCylinder(THREE, 9.8, 48.0, 0.88);
  group.add(outerLayer.mesh, innerLayer.mesh);

  const count = isMobile ? 84 : 175;
  const beamGeo = new THREE.PlaneGeometry(0.13, 22.0);
  beamGeo.rotateX(Math.PI * 0.5);
  const palette = ['#FFD45A', '#FFF4C8', '#38B6FF', '#1E78FF', '#FFBA3B', '#72E2FF'];
  const beams = [];

  for (let i = 0; i < count; i += 1) {
    const theta = Math.random() * Math.PI * 2;
    const rad = 3.8 + Math.random() * 8.8;
    if (Math.abs(Math.cos(theta) * rad) < 2.2 && Math.sin(theta) * rad < 0.8) continue;
    const mat = new THREE.MeshBasicMaterial({
      color: palette[i % palette.length],
      transparent: true,
      opacity: 0.44 + Math.random() * 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(beamGeo, mat);
    m.position.set(Math.cos(theta) * rad, Math.sin(theta) * rad * 0.74 + 0.55, -Math.random() * 98);
    m.rotation.z = theta;
    group.add(m);
    beams.push({ mesh: m, spd: 32 + Math.random() * 44 });
  }

  return {
    group,
    update(dt, t, speed = 1.0) {
      outerLayer.uni.uTime.value = t;
      outerLayer.uni.uSpeed.value = speed;
      innerLayer.uni.uTime.value = t * 1.18;
      innerLayer.uni.uSpeed.value = speed * 1.22;
      for (const b of beams) {
        b.mesh.position.z += b.spd * speed * dt;
        if (b.mesh.position.z > 14) {
          b.mesh.position.z = -90 - Math.random() * 16;
        }
      }
    },
  };
}

/**
 * @brief Cree la colonne prismatique verticale du Bifrost qui tombe du ciel étoilé et RENTRE physiquement dans le sol
 *        (y = -1.5 -> +34m) avec onde d'impact et couronne de plasma au point de contact avec le Sceau Asgardien !
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @return {{group: import('../vendor/three/three.module.min.js').Group, update: (t: number, intensity: number) => void}} Colonne 3D.
 */
export function createVerticalBifrostColumn(THREE) {
  const group = new THREE.Group();
  const uni = { uTime: { value: 0 }, uIntensity: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;

      vec3 colSpectrum(float x) {
        vec3 c0 = vec3(1.00, 0.82, 0.22);
        vec3 c1 = vec3(1.00, 0.95, 0.70);
        vec3 c2 = vec3(0.18, 0.78, 1.00);
        vec3 c3 = vec3(0.06, 0.46, 0.98);
        vec3 c4 = vec3(1.00, 0.70, 0.16);
        float s = fract(x) * 5.0;
        if (s < 1.0) return mix(c0, c1, s);
        if (s < 2.0) return mix(c1, c2, s - 1.0);
        if (s < 3.0) return mix(c2, c3, s - 2.0);
        if (s < 4.0) return mix(c3, c4, s - 3.0);
        return mix(c4, c0, s - 4.0);
      }

      void main() {
        // Multiples entiers exacts de 2*PI + fondu Fresnel sur les bords -> ZERO couture UV et ZERO bord dur de cylindre !
        float tau = 6.2831853;
        float razor1 = pow(0.5 + 0.5 * sin(vUv.x * tau * 9.0 + sin(vUv.y * 7.0 + uTime * 5.5)), 4.5);
        float razor2 = pow(0.5 + 0.5 * cos(vUv.x * tau * 5.0 - uTime * 3.2), 3.8);
        float plunge = 0.58 + 0.42 * sin(vUv.y * 26.0 + uTime * 20.0);
        float edgeSoft = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.75);
        vec3 rainbow = colSpectrum(vUv.x * 2.0 - uTime * 0.22);
        float groundFlare = exp(-pow((vUv.y - 0.045) * 20.0, 2.0)) * 0.65;
        float ribbons = razor1 * 0.68 + razor2 * 0.32;
        vec3 col = rainbow * (0.38 + 0.95 * ribbons * plunge) + vec3(0.40, 0.94, 1.0) * groundFlare;
        float topFade = smoothstep(1.0, 0.70, vUv.y);
        float alpha = clamp((0.10 + 0.50 * ribbons * plunge + groundFlare * 0.5) * edgeSoft * topFade * uIntensity, 0.0, 0.65);
        gl_FragColor = vec4(col * edgeSoft * uIntensity, alpha);
      }
    `,
  });

  // Plonge sous y=0 (y=-1.5 -> +34.5) avec un rayon fin et translucide pour laisser admirer le Hangar et le Gant !
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.24, 36, 48, 1, true), mat);
  outer.position.y = 16.5;

  const innerMat = mat.clone();
  innerMat.uniforms = { uTime: uni.uTime, uIntensity: uni.uIntensity };
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 36, 32, 1, true), innerMat);
  inner.position.y = 16.5;

  const crownMat = new THREE.MeshBasicMaterial({
    color: '#38E8FF',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const crown = new THREE.Mesh(new THREE.RingGeometry(0.48, 1.85, 48), crownMat);
  crown.rotation.x = -Math.PI * 0.5;
  crown.position.y = 0.12;

  group.add(outer, inner, crown);

  return {
    group,
    update(t, intensity) {
      uni.uTime.value = t;
      uni.uIntensity.value = intensity;
      outer.rotation.y = t * 0.85;
      inner.rotation.y = -t * 1.45;
      crownMat.opacity = Math.min(0.55, intensity * (0.36 + 0.16 * Math.sin(t * 9.0)));
      crown.scale.setScalar(1.0 + 0.08 * Math.sin(t * 7.5));
    },
  };
}

/**
 * @brief Cree une eruption procedurale 3D PURE GLSL du Bifrost Or & Bleu Electrique qui JAILLIT DU SOL
 *        (zero image plate .webp !) : fissures radiales incandescentes jaune-or, reflets bleus electriques,
 *        onde de choc montante et lames de lumiere volumetriques jaillissant du point d'impact de Stormbreaker.
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @return {{group: import('../vendor/three/three.module.min.js').Group, placeAt: (cx: number, cz: number, radiusScale: number) => void, update: (t: number, reveal: number) => void}} Eruption 3D.
 */
export function createGoldenBlueBifrostEruption(THREE) {
  const group = new THREE.Group();
  const uni = {
    uTime: { value: 0 },
    uReveal: { value: 0.0 },
  };

  // 1) Fissures incandescentes or-jaune + reflets bleus electriques qui epousent le relief 3D de la neige
  const groundMat = new THREE.ShaderMaterial({
    uniforms: uni,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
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

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 c = vUv - 0.5;
        float r = length(c) * 2.0;
        if (r > 1.0 || uReveal <= 0.001) discard;

        float ang = atan(c.y, c.x);
        float nWarp = noise(vec2(ang * 4.0, r * 6.5 - uTime * 0.4)) * 2.0 - 1.0;
        float mask = smoothstep(uReveal + 0.06, max(0.0, uReveal - 0.14), r);

        // 12 fissures radiales nettes + sous-fractures sinueuses
        float cr1 = pow(abs(sin(ang * 6.0 + nWarp * 1.15)), 16.0);
        float cr2 = pow(abs(sin(ang * 11.0 - nWarp * 1.65 + r * 3.0)), 22.0);
        float cracks = clamp((cr1 * 0.9 + cr2 * 0.65) * smoothstep(1.0, 0.12, r), 0.0, 1.0);

        // Onde de choc lumineuse or/bleue qui se propage depuis le bout de Stormbreaker
        float shockRing = smoothstep(0.11, 0.0, abs(r - uReveal)) * (1.0 - uReveal * 0.25);
        float innerCore = exp(-r * r * 11.5);
        float blueRipple = pow(0.5 + 0.5 * sin(r * 18.0 - uTime * 7.2 + nWarp), 5.0) * smoothstep(0.95, 0.18, r);

        vec3 goldHot = vec3(1.00, 0.78, 0.16);
        vec3 whiteCore = vec3(1.00, 0.92, 0.56);
        vec3 blueEdge = vec3(0.10, 0.68, 1.00);

        vec3 col = goldHot * (cracks * 1.45 + innerCore * 0.72)
          + whiteCore * (innerCore * 0.34 + shockRing * 0.55)
          + blueEdge * (blueRipple * 0.92 + shockRing * 0.78 + cracks * 0.52 * r);
        float alpha = clamp((cracks * 0.92 + innerCore * 0.68 + shockRing * 0.78 + blueRipple * 0.52) * mask, 0.0, 0.90);
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  });

  const baseSize = 7.4;
  const groundGeo = new THREE.PlaneGeometry(baseSize, baseSize, 28, 28);
  groundGeo.rotateX(-Math.PI * 0.5);
  const baseXZ = Float32Array.from(groundGeo.attributes.position.array);
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.renderOrder = 3;

  // 2) Couronne de lames de lumiere 3D Or/Bleu qui JAILLISSENT verticalement depuis le sol !
  const plumeMat = new THREE.ShaderMaterial({
    uniforms: uni,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uReveal;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float tau = 6.2831853;
        float rays = pow(0.5 + 0.5 * sin(vUv.x * tau * 12.0 + sin(vUv.y * 5.0 - uTime * 4.5) * 1.4), 5.0);
        float shimmer = 0.62 + 0.38 * sin(vUv.y * 16.0 - uTime * 9.0 + vUv.x * tau * 3.0);
        float edgeSoft = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.35);
        float rise = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.06, vUv.y);
        vec3 gold = vec3(1.00, 0.80, 0.22);
        vec3 blue = vec3(0.14, 0.74, 1.00);
        vec3 col = mix(gold, blue, smoothstep(0.18, 0.85, vUv.y) * 0.72 + 0.28 * sin(vUv.x * tau * 4.0 + uTime));
        float alpha = clamp(rays * shimmer * rise * edgeSoft * uReveal * 0.92, 0.0, 0.82);
        gl_FragColor = vec4(col * (0.9 + rays * 0.9) * edgeSoft * uReveal, alpha);
      }
    `,
  });

  const plumeRing = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 0.58, 4.8, 40, 1, true), plumeMat);
  plumeRing.position.y = 2.25;
  group.add(groundMesh, plumeRing);

  const placeAt = (cx, cz, radiusScale = 1.0) => {
    group.position.set(0, 0, 0);
    const arr = groundGeo.attributes.position.array;
    for (let i = 0; i < arr.length; i += 3) {
      const wx = cx + baseXZ[i] * radiusScale;
      const wz = cz + baseXZ[i + 2] * radiusScale;
      arr[i] = wx;
      arr[i + 1] = sampleSnowHeightGltf(wx, wz) + 0.06;
      arr[i + 2] = wz;
    }
    groundGeo.attributes.position.needsUpdate = true;
    groundGeo.computeBoundingSphere();
    plumeRing.position.set(cx, sampleSnowHeightGltf(cx, cz) + 2.2, cz);
    plumeRing.scale.set(radiusScale, 0.65 + 0.45 * radiusScale, radiusScale);
  };
  placeAt(0, -0.4, 1.0);

  return {
    group,
    placeAt,
    update(t, reveal = 1.0) {
      uni.uTime.value = t;
      uni.uReveal.value = reveal;
      plumeRing.rotation.y = t * 0.65;
    },
  };
}

/**
 * @brief Peint l'illustration scenique specifique a chacun des 8 chapitres de 2026 dans son ouverture incurvee.
 */
function paintPortalArtwork(ctx, ev, idx) {
  if (idx % 4 === 0) {
    ctx.fillStyle = '#050914';
    ctx.beginPath();
    ctx.arc(520, 390, 220, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ev.accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(520, 390, 222, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
  } else if (idx % 4 === 1) {
    ctx.strokeStyle = '#FFF6DF';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(450, 360);
    ctx.quadraticCurveTo(505, 225, 565, 95);
    ctx.stroke();
    for (let c = 0; c < 7; c += 1) {
      ctx.fillStyle = `rgba(255, 238, 210, ${0.16 + (c % 3) * 0.08})`;
      ctx.beginPath();
      ctx.arc(420 + c * 34, 350 + (c % 2) * 18, 36 + (c % 3) * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (idx % 4 === 2) {
    for (let b = 0; b < 7; b += 1) {
      ctx.strokeStyle = b % 2 === 0 ? `${ev.accent}AA` : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(350 + b * 54, 48);
      ctx.lineTo(500 + (b - 3) * 26, 330);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(5, 10, 24, 0.85)';
    for (let tw = 0; tw < 14; tw += 1) {
      const h = 55 + ((tw * 47 + idx * 19) % 115);
      ctx.fillRect(360 + tw * 28, 340 - h, 21, h);
    }
    for (const [fx, fy, fr] of [[470, 145, 56], [585, 125, 68], [655, 185, 44]]) {
      for (let r = 0; r < 16; r += 1) {
        const a = (r / 16) * Math.PI * 2;
        ctx.strokeStyle = r % 2 === 0 ? ev.accent : '#FFF6DC';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + Math.cos(a) * fr, fy + Math.sin(a) * fr);
        ctx.stroke();
      }
    }
  }
}

/**
 * @brief Dessine une texture Canvas 2D haute resolution pour une ouverture "Evenement Marquant 2026".
 */
function buildEventPortalTexture(THREE, ev, idx) {
  const cvs = document.createElement('canvas');
  cvs.width = 768;
  cvs.height = 480;
  const ctx = cvs.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 768, 480);
  grad.addColorStop(0, ev.c1);
  grad.addColorStop(0.55, '#071126');
  grad.addColorStop(1, ev.c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 480);

  for (let s = 0; s < 52; s += 1) {
    const sx = ((s * 173 + idx * 97) % 720) + 24;
    const sy = ((s * 113 + idx * 53) % 300) + 24;
    ctx.fillStyle = s % 4 === 0 ? ev.accent : 'rgba(255,255,255,0.78)';
    ctx.beginPath();
    ctx.arc(sx, sy, (s % 3) * 0.8 + 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  const rad = ctx.createRadialGradient(525, 185, 10, 525, 185, 255);
  rad.addColorStop(0, 'rgba(255, 252, 240, 0.92)');
  rad.addColorStop(0.28, `${ev.accent}BB`);
  rad.addColorStop(1, 'rgba(6, 11, 24, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 768, 480);

  paintPortalArtwork(ctx, ev, idx);

  const dark = ctx.createLinearGradient(0, 185, 0, 480);
  dark.addColorStop(0, 'rgba(4, 8, 18, 0.04)');
  dark.addColorStop(1, 'rgba(4, 8, 18, 0.90)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 185, 768, 295);

  ctx.strokeStyle = ev.accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 740, 452);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(26, 26, 716, 428);

  ctx.fillStyle = 'rgba(6, 12, 26, 0.86)';
  ctx.fillRect(36, 36, 256, 42);
  ctx.strokeStyle = ev.accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 256, 42);

  ctx.fillStyle = ev.accent;
  ctx.font = '700 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText(ev.badge, 52, 63);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.font = '700 54px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(`0${idx + 1}`, 664, 82);

  ctx.fillStyle = '#F6F9FF';
  ctx.font = '700 40px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(ev.title, 42, 374);

  ctx.fillStyle = '#D5E4FA';
  ctx.font = '500 20px "DM Sans", system-ui, sans-serif';
  ctx.fillText(`${ev.date}  ·  Traverser cette ouverture →`, 42, 416);

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @brief Cree la Galerie Cylindrique 360 degres d'ouvertures incurvees autour du regard 1re personne.
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @param {ReadonlyArray<object>} events Liste EVENTS_2026.
 * @return {{group: import('../vendor/three/three.module.min.js').Group, portals: Array<object>, update: (t: number, velocity: number, hoveredId: string|null) => void}} Anneau 3D.
 */
export function createCurvedPortalRing(THREE, events) {
  const group = new THREE.Group();
  const radius = 7.6;
  const portals = [];

  for (let i = 0; i < events.length; i += 1) {
    const ev = events[i];
    const angle = (i / events.length) * Math.PI * 2 + 0.36;
    const rowY = i % 2 === 0 ? 0.35 : 1.75;

    const geo = new THREE.PlaneGeometry(3.9, 2.44, 28, 18);
    const tex = buildEventPortalTexture(THREE, ev, i);
    const uniforms = {
      uMap: { value: tex },
      uRadius: { value: radius },
      uVelocity: { value: 0 },
      uHover: { value: 0 },
      uTime: { value: 0 },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uRadius;
        uniform float uVelocity;
        uniform float uHover;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          float bend = (p.x * p.x) / (2.0 * uRadius);
          p.z += bend;
          p.y += sin(uv.x * 3.14159) * uVelocity * 0.40;
          p.z += uHover * 0.46;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform float uHover;
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec4 texel = texture2D(uMap, vUv);
          float edgeX = min(vUv.x, 1.0 - vUv.x);
          float edgeY = min(vUv.y, 1.0 - vUv.y);
          float rim = smoothstep(0.065, 0.0, min(edgeX, edgeY));
          vec3 glow = vec3(0.28, 0.94, 1.0) * rim * (0.42 + 0.90 * uHover + 0.16 * sin(uTime * 4.0));
          gl_FragColor = vec4(texel.rgb + glow, 0.96);
        }
      `,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(Math.sin(angle) * radius, rowY, -Math.cos(angle) * radius);
    mesh.lookAt(0, 0.55, 0);
    mesh.userData = { portalEvent: ev, portalIndex: i, baseAngle: angle, baseY: rowY };
    group.add(mesh);
    portals.push({ mesh, uniforms, event: ev });
  }

  return {
    group,
    portals,
    update(t, velocity, hoveredId) {
      for (const p of portals) {
        p.uniforms.uTime.value = t;
        p.uniforms.uVelocity.value = velocity;
        const targetH = hoveredId === p.event.id ? 1.0 : 0.0;
        p.uniforms.uHover.value += (targetH - p.uniforms.uHover.value) * 0.14;
      }
    },
  };
}

/**
 * @brief Cree un shader GLSL de Joyau d'Infini facette (bord profond sature + coeur stellaire incandescent + facettes Fresnel)
 *        pour que les 6 Pierres du Gant ressemblent a de vrais cristaux cosmiques Marvel et non a des pastilles plates !
 */
function createInfinityJewelMaterial(THREE, hexColor) {
  const baseCol = new THREE.Color(hexColor);
  const uni = {
    uColor: { value: baseCol },
    uGlow: { value: 1.0 },
    uTime: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni,
    vertexShader: `
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vLocal;
      void main() {
        vLocal = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uGlow;
      uniform float uTime;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      varying vec3 vLocal;
      void main() {
        vec3 n = normalize(cross(dFdx(vLocal), dFdy(vLocal)));
        float ndv = clamp(dot(normalize(vNormalV), normalize(vViewDir)), 0.0, 1.0);
        // Facettes cristallines nettes + coeur incandescent concentre + bord profond sature
        float facetSpark = pow(abs(sin(n.x * 9.0 + n.y * 7.0 + uTime * 1.4)), 6.0);
        float hotCore = pow(ndv, 2.8);
        float rim = pow(1.0 - ndv, 2.4);
        vec3 deepGem = uColor * 0.52;
        vec3 midGem = uColor * (1.25 + 0.35 * facetSpark);
        vec3 coreWhite = mix(uColor * 1.8, vec3(1.0, 0.99, 0.94), 0.72);
        vec3 col = mix(deepGem, midGem, ndv) + coreWhite * hotCore * (0.68 * uGlow) + uColor * rim * (0.9 * uGlow);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return { mat, uni };
}

/**
 * @brief Sublime en Three.js le bronze antique 2K du Gant (zero tache blanche, normal map renforcee, 6 vrais cristaux GLSL facettes
 *        + arcs d'energie du Snap) et l'acier Uru de Stormbreaker.
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @param {import('../vendor/three/three.module.min.js').Object3D} root Modele GLB charge.
 * @param {'gauntlet'|'stormbreaker'} kind Type d'artefact.
 * @param {number} maxAnisotropy Anisotropie maximale GPU.
 * @return {Array<import('../vendor/three/three.module.min.js').Mesh>} Sous-elements dynamiques (6 joyaux).
 */
export function enhanceMarvelPropInThree(THREE, root, kind, maxAnisotropy = 8) {
  const extras = [];
  root.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    const m = child.material;
    for (const key of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
      if (m[key]) {
        m[key].anisotropy = maxAnisotropy;
        m[key].needsUpdate = true;
      }
    }
    if (kind === 'gauntlet') {
      // Bronze antique profond et cisele : reflets HDR maitrises, relief normal-map net, zero brulure blanche !
      m.envMapIntensity = 0.78;
      m.roughness = 0.42;
      m.metalness = 0.88;
      m.emissiveIntensity = 0.45;
      if (m.normalScale) m.normalScale.set(1.45, 1.45);
    } else {
      m.envMapIntensity = 1.15;
      m.emissiveIntensity = 2.1;
      if (m.normalScale) m.normalScale.set(1.3, 1.3);
    }
  });

  if (kind === 'gauntlet') {
    const stoneSpecs = [
      { id: 'power', color: '#B43CFF', pos: [-0.612, 0.480, -0.192], scale: [0.052, 0.068, 0.040] },
      { id: 'reality', color: '#FF2442', pos: [-0.339, 0.527, -0.276], scale: [0.058, 0.076, 0.044] },
      { id: 'space', color: '#1C9CFF', pos: [-0.018, 0.551, -0.258], scale: [0.058, 0.076, 0.044] },
      { id: 'soul', color: '#FF8414', pos: [0.256, 0.527, -0.192], scale: [0.056, 0.074, 0.042] },
      { id: 'mind', color: '#FFC818', pos: [-0.172, 0.124, -0.382], scale: [0.100, 0.135, 0.058] },
      { id: 'time', color: '#14F068', pos: [0.660, 0.006, -0.166], scale: [0.050, 0.066, 0.040] },
    ];
    const gemGeo = new THREE.IcosahedronGeometry(1, 1);
    for (const st of stoneSpecs) {
      const { mat, uni } = createInfinityJewelMaterial(THREE, st.color);
      const gem = new THREE.Mesh(gemGeo, mat);
      gem.position.set(st.pos[0], st.pos[1], st.pos[2]);
      gem.scale.set(st.scale[0], st.scale[1], st.scale[2]);
      gem.userData = { stoneId: st.id, baseColor: st.color, baseScale: st.scale, jewelUni: uni };
      root.add(gem);
      extras.push(gem);
    }
  }
  return extras;
}
