/**
 * @file bifrost-shaders.js
 * @brief Shaders Three.js GLSL haute fidelite :
 *        - Pont Arc-en-Ciel 3D cristallin biseaute a caustiques prismatiques,
 *        - Flux volumetriques multi-couches du Bifrost (Thor: Ragnarok),
 *        - Colonne verticale prismatique du Bifrost + Sceau Asgardien 1:1 brule dans la neige (bifrost-seal.webp),
 *        - Galerie cylindrique 360 degres d'ouvertures illustrees 2026 & rehaussement PBR/joyaux 3D du Gant.
 */

/**
 * @brief Cree le Pont Arc-en-Ciel 3D cristallin facette avec bordures biseautees sous l'observateur humain.
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @return {{mesh: import('../vendor/three/three.module.min.js').Group, update: (t: number, speed: number) => void}} Pont 3D.
 */
export function createRainbowBridgeMesh(THREE) {
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(3.6, 0.24, 116, 18, 1, 140);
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
        vec3 c0 = vec3(0.08, 0.96, 0.60);
        vec3 c1 = vec3(0.14, 0.86, 1.00);
        vec3 c2 = vec3(1.00, 0.78, 0.28);
        vec3 c3 = vec3(1.00, 0.26, 0.62);
        vec3 c4 = vec3(0.56, 0.34, 1.00);
        float s = fract(t) * 5.0;
        if (s < 1.0) return mix(c0, c1, s);
        if (s < 2.0) return mix(c1, c2, s - 1.0);
        if (s < 3.0) return mix(c2, c3, s - 2.0);
        if (s < 4.0) return mix(c3, c4, s - 3.0);
        return mix(c4, c0, s - 4.0);
      }

      void main() {
        float ux = vLocalPos.x / 1.8;
        float zNorm = (vLocalPos.z + 58.0) / 116.0;
        float flow = vLocalPos.z * 0.48 - uTime * (2.6 * uSpeed);

        // Facettes cristallines losanges/triangles refractives (comme le verre prismatique du concept art)
        float fA = abs(fract(ux * 1.65 + flow * 0.35) - 0.5);
        float fB = abs(fract(ux * 1.65 - flow * 0.35) - 0.5);
        float fC = abs(fract(ux * 3.30 + 0.25) - 0.5);
        float bevel = smoothstep(0.055, 0.005, min(min(fA, fB), fC * 0.85));
        float cellId = floor(ux * 3.3 + flow * 0.7) * 0.17 + floor(ux * 1.65 - flow * 0.7) * 0.23;

        vec3 specA = bifrostPrism(ux * 0.72 + cellId * 0.18 - uTime * 0.22);
        vec3 specB = bifrostPrism(ux * 1.35 - flow * 0.08 + 0.35);
        vec3 crystalBase = mix(vec3(0.05, 0.10, 0.20), specA, 0.62);

        // Veines d'energie internes ultra-rapides sous la glace cristalline
        float caustic = pow(0.5 + 0.5 * sin(ux * 14.0 + sin(flow * 1.3) * 2.2), 3.2);
        float surge = 0.55 + 0.45 * sin(flow * 1.9 - uTime * 5.0);
        vec3 col = crystalBase * (0.45 + 0.85 * caustic * surge) + specB * bevel * 0.95;

        // Reflet speculaire vitreux au centre et rives biseautees incandescentes
        float centerSheen = exp(-ux * ux * 3.5) * 0.32;
        float rail = smoothstep(0.76, 0.98, abs(ux));
        col += vec3(0.95, 0.98, 1.0) * (centerSheen + bevel * 0.38) + mix(vec3(0.35, 0.95, 1.0), vec3(1.0, 0.86, 0.55), rail) * rail * 1.15;

        // Tranche laterale 3D du pont
        if (abs(vNormalW.y) < 0.4) {
          col = bifrostPrism(flow * 0.15) * 1.25 + vec3(0.35, 0.85, 1.0) * 0.4;
        }

        float distFade = smoothstep(0.0, 0.10, zNorm) * smoothstep(1.0, 0.93, zNorm);
        float alpha = clamp((0.76 + 0.18 * bevel + 0.20 * rail) * distFade, 0.0, 0.97);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const deck = new THREE.Mesh(geo, mat);
  deck.position.set(0, -1.56, -44);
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
 * @brief Cree une couche cylindrique GLSL de rubans plasma paralleles du Bifrost (style Thor: Ragnarok).
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @param {number} radius Rayon du cylindre.
 * @param {number} freq Frequence angulaire des stries.
 * @param {number} opacityMul Gain d'opacite.
 * @return {{mesh: import('../vendor/three/three.module.min.js').Mesh, uni: {uTime: {value: number}, uSpeed: {value: number}}}} Couche.
 */
function buildRagnarokStreamCylinder(THREE, radius, freq, opacityMul) {
  const geo = new THREE.CylinderGeometry(radius, radius * 0.92, 128, 56, 1, true);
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
        vec3 c0 = vec3(0.05, 0.96, 0.56);
        vec3 c1 = vec3(0.12, 0.88, 1.00);
        vec3 c2 = vec3(1.00, 0.97, 0.88);
        vec3 c3 = vec3(1.00, 0.64, 0.16);
        vec3 c4 = vec3(0.92, 0.20, 0.66);
        float s = fract(t) * 5.0;
        if (s < 1.0) return mix(c0, c1, s);
        if (s < 2.0) return mix(c1, c2, s - 1.0);
        if (s < 3.0) return mix(c2, c3, s - 2.0);
        if (s < 4.0) return mix(c3, c4, s - 3.0);
        return mix(c4, c0, s - 4.0);
      }

      void main() {
        float ang = vUv.x * uFreq;
        float zFlow = vUv.y * 2.8 - uTime * (2.15 * uSpeed);

        float n1 = noise(vec2(ang * 1.35, zFlow));
        float n2 = noise(vec2(ang * 3.8, zFlow * 1.9));
        float razor = pow(abs(sin(ang * 4.2 + n1 * 1.8)), 12.0);
        float sheet = pow(max(0.0, n1 * 0.68 + n2 * 0.32 - 0.18), 2.3);

        // Degage une voute celeste etoilee au zenith pour le contraste spatial
        float angleRad = vUv.x * 6.28318;
        float sideWeight = 0.42 + 0.58 * abs(cos(angleRad));

        float intensity = (sheet * 1.25 + razor * 1.65) * sideWeight * uGain;
        vec3 col = ragnarokSpectrum(vUv.x * 3.2 + n1 * 0.32);
        col = mix(col, vec3(1.0, 0.99, 0.95), clamp(razor * 0.55, 0.0, 0.65));

        float endFade = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.14, vUv.y);
        gl_FragColor = vec4(col * intensity * endFade, clamp(intensity * endFade * 0.78, 0.0, 0.92));
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.z = -40;
  return { mesh, uni };
}

/**
 * @brief Cree les flux volumetriques multi-couches du Bifrost (2 gaines plasma GLSL + faisceaux 3D + halo d'horizon).
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @param {boolean} isMobile Adapte la densite sur mobile.
 * @return {{group: import('../vendor/three/three.module.min.js').Group, update: (dt: number, t: number, speed: number) => void}} Flux Bifrost.
 */
export function createBifrostLightStreams(THREE, isMobile) {
  const group = new THREE.Group();
  const outerLayer = buildRagnarokStreamCylinder(THREE, 14.0, 34.0, 1.48);
  const innerLayer = buildRagnarokStreamCylinder(THREE, 9.8, 48.0, 0.86);
  group.add(outerLayer.mesh, innerLayer.mesh);

  const count = isMobile ? 84 : 170;
  const beamGeo = new THREE.PlaneGeometry(0.13, 22.0);
  beamGeo.rotateX(Math.PI * 0.5);
  const palette = ['#2BFF98', '#26E6FF', '#FFF9EC', '#FFB340', '#FF4FA3', '#68B6FF'];
  const beams = [];

  for (let i = 0; i < count; i += 1) {
    const theta = Math.random() * Math.PI * 2;
    const rad = 3.9 + Math.random() * 8.6;
    if (Math.abs(Math.cos(theta) * rad) < 2.3 && Math.sin(theta) * rad < 0.7) continue;
    const mat = new THREE.MeshBasicMaterial({
      color: palette[i % palette.length],
      transparent: true,
      opacity: 0.42 + Math.random() * 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(beamGeo, mat);
    m.position.set(Math.cos(theta) * rad, Math.sin(theta) * rad * 0.74 + 0.55, -Math.random() * 94);
    m.rotation.z = theta;
    group.add(m);
    beams.push({ mesh: m, spd: 30 + Math.random() * 44 });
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
          b.mesh.position.z = -88 - Math.random() * 16;
        }
      }
    },
  };
}

/**
 * @brief Cree la colonne verticale prismatique arc-en-ciel du Bifrost qui frappe la neige au decollage et a l'atterrissage.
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
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;

      vec3 colSpectrum(float x) {
        vec3 a = vec3(0.10, 0.95, 0.58);
        vec3 b = vec3(0.16, 0.86, 1.00);
        vec3 c = vec3(1.00, 0.78, 0.30);
        vec3 d = vec3(0.95, 0.28, 0.68);
        float s = fract(x) * 4.0;
        if (s < 1.0) return mix(a, b, s);
        if (s < 2.0) return mix(b, c, s - 1.0);
        if (s < 3.0) return mix(c, d, s - 2.0);
        return mix(d, a, s - 3.0);
      }

      void main() {
        float streaks = 0.55 + 0.45 * sin(vUv.x * 44.0 + uTime * 3.0);
        float descend = 0.72 + 0.28 * sin(vUv.y * 22.0 + uTime * 16.0);
        vec3 rainbow = colSpectrum(vUv.x * 2.0 + uTime * 0.25);
        vec3 hotCore = mix(rainbow, vec3(1.0, 0.98, 0.92), 0.48 * streaks);
        float vFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
        float alpha = clamp(streaks * descend * vFade * uIntensity, 0.0, 0.96);
        gl_FragColor = vec4(hotCore * (1.35 * uIntensity), alpha);
      }
    `,
  });

  const outer = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.05, 34, 40, 1, true), mat);
  const coreMat = new THREE.MeshBasicMaterial({
    color: '#FFF9EA',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.82, 34, 24, 1, true), coreMat);
  outer.position.y = 17;
  core.position.y = 17;
  group.add(outer, core);

  return {
    group,
    update(t, intensity) {
      uni.uTime.value = t;
      uni.uIntensity.value = intensity;
      coreMat.opacity = Math.min(0.95, intensity * 0.92);
      outer.rotation.y = t * 1.4;
    },
  };
}

/**
 * @brief Hauteur exacte du terrain enneige Blender en coordonnees glTF Three.js (x_gltf = x_b, z_gltf = -y_b).
 * @param {number} wx Coordonnee X monde Three.js.
 * @param {number} wz Coordonnee Z monde Three.js.
 * @return {number} Hauteur Y exacte de la neige.
 */
function sampleSnowHeightGltf(wx, wz) {
  const yb = -wz;
  const r = Math.hypot(wx, yb - 1.5);
  const flat = Math.exp(-(r * r) / 48.0);
  const hills = 0.55 * Math.sin(wx * 0.24 + 0.4) * Math.cos(yb * 0.19)
    + 0.42 * Math.sin(wx * 0.14 - yb * 0.18)
    + 0.018 * Math.pow(Math.max(0.0, r - 6.0), 1.45);
  const rear = Math.max(0.0, (yb - 9.0) * 0.08);
  return (hills + rear) * (1.0 - 0.90 * flat);
}

/**
 * @brief Cree le Sceau d'atterrissage Asgardien 1:1 (bifrost-seal.webp) epousant au millimetre le relief 3D de la neige.
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @param {number} maxAniso Anisotropie GPU.
 * @return {{mesh: import('../vendor/three/three.module.min.js').Mesh, placeAt: (cx: number, cz: number, radiusScale: number) => void, update: (t: number, reveal: number) => void}} Sceau 3D.
 */
export function createAsgardianGroundSeal(THREE, maxAniso = 8) {
  const tex = new THREE.TextureLoader().load('/assets/bifrost-seal.webp');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;

  const uni = {
    uSeal: { value: tex },
    uTime: { value: 0 },
    uReveal: { value: 1.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms: uni,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uSeal;
      uniform float uTime;
      uniform float uReveal;
      varying vec2 vUv;

      void main() {
        vec2 c = vUv - 0.5;
        float r = length(c) * 2.0;
        if (r > 1.0 || uReveal <= 0.001) discard;

        float burnMask = smoothstep(uReveal + 0.05, max(0.0, uReveal - 0.07), r);
        float frontRing = smoothstep(0.08, 0.0, abs(r - uReveal)) * step(uReveal, 0.98);

        vec3 sealRgb = texture2D(uSeal, vUv).rgb;
        float runeLum = max(sealRgb.r, max(sealRgb.g, sealRgb.b));

        float charDisk = smoothstep(0.98, 0.72, r) * burnMask;
        vec3 scorched = vec3(0.035, 0.028, 0.024);

        float emberPulse = 0.88 + 0.22 * sin(uTime * 3.4 - r * 9.0);
        float ang = atan(c.y, c.x);
        float arcWave = pow(max(0.0, sin(ang * 8.0 + sin(r * 18.0 - uTime * 7.5) * 2.4)), 14.0);
        vec3 cyanArc = vec3(0.18, 0.92, 1.0) * arcWave * smoothstep(0.96, 0.25, r) * 0.85;

        vec3 emissiveRunes = sealRgb * (1.55 * emberPulse) + vec3(1.0, 0.82, 0.35) * frontRing * 1.9 + cyanArc;
        vec3 finalCol = mix(scorched, emissiveRunes, clamp(runeLum * 1.35 + frontRing + arcWave * 0.6, 0.0, 1.0));
        float alpha = clamp(charDisk * 0.78 + runeLum * burnMask * 0.95 + frontRing * 0.9, 0.0, 0.97);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });

  const baseSize = 7.2;
  const geo = new THREE.PlaneGeometry(baseSize, baseSize, 32, 32);
  geo.rotateX(-Math.PI * 0.5);
  const baseXZ = Float32Array.from(geo.attributes.position.array);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;

  const placeAt = (cx, cz, radiusScale = 1.0) => {
    mesh.position.set(0, 0, 0);
    mesh.scale.setScalar(1.0);
    const arr = geo.attributes.position.array;
    for (let i = 0; i < arr.length; i += 3) {
      const wx = cx + baseXZ[i] * radiusScale;
      const wz = cz + baseXZ[i + 2] * radiusScale;
      arr[i] = wx;
      arr[i + 1] = sampleSnowHeightGltf(wx, wz) + 0.065;
      arr[i + 2] = wz;
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeBoundingSphere();
  };
  placeAt(0, 4.45, 1.0);

  return {
    mesh,
    placeAt,
    update(t, reveal = 1.0) {
      uni.uTime.value = t;
      uni.uReveal.value = reveal;
    },
  };
}

/**
 * @brief Peint l'illustration scenique specifique a chacun des 8 chapitres de 2026 dans son ouverture incurvee.
 * @param {CanvasRenderingContext2D} ctx Contexte 2D 768x480.
 * @param {object} ev Donnees evenement.
 * @param {number} idx Index (0..7).
 * @return {void}
 */
function paintPortalArtwork(ctx, ev, idx) {
  if (idx % 4 === 0) {
    // Horizon planetaire / eclipse solaire / aube cosmique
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
    // Fusee / ascension lumineuse percant les nuages (comme sur le concept art !)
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
    // Grande scene / projecteurs convergents & silhouettes vibrantes (comme le portail gauche du concept art !)
    for (let b = 0; b < 7; b += 1) {
      ctx.strokeStyle = b % 2 === 0 ? `${ev.accent}AA` : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(350 + b * 54, 48);
      ctx.lineTo(500 + (b - 3) * 26, 330);
      ctx.stroke();
    }
  } else {
    // Skyline nocturne & bouquets de feux d'artifice (comme le portail droit du concept art !)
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
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @param {object} ev Objet evenement.
 * @param {number} idx Index.
 * @return {import('../vendor/three/three.module.min.js').CanvasTexture} Texture portail.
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
 * @brief Cree la Galerie Cylindrique 360 degres d'ouvertures incurvees autour de l'observateur humain central.
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @param {ReadonlyArray<object>} events Liste EVENTS_2026.
 * @return {{group: import('../vendor/three/three.module.min.js').Group, portals: Array<object>, update: (t: number, velocity: number, hoveredId: string|null) => void}} Anneau 3D.
 */
export function createCurvedPortalRing(THREE, events) {
  const group = new THREE.Group();
  const radius = 7.5;
  const portals = [];

  for (let i = 0; i < events.length; i += 1) {
    const ev = events[i];
    const angle = (i / events.length) * Math.PI * 2 + 0.38;
    const rowY = i % 2 === 0 ? 0.55 : 2.15;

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
          p.y += sin(uv.x * 3.14159) * uVelocity * 0.45;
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
    mesh.lookAt(0, rowY * 0.85, 0);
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
 * @brief Sublime en Three.js les textures 2K et ajoute les vrais joyaux 3D en relief sur le Gant + eclats Bifrost sur Stormbreaker.
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @param {import('../vendor/three/three.module.min.js').Object3D} root Modele GLB charge.
 * @param {'gauntlet'|'stormbreaker'} kind Type d'artefact.
 * @param {number} maxAnisotropy Anisotropie maximale GPU.
 * @return {Array<import('../vendor/three/three.module.min.js').Mesh>} Sous-elements dynamiques (pierres / eclats).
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
      m.envMapIntensity = 1.8;
      m.roughness = Math.min(m.roughness ?? 0.35, 0.35);
      m.metalness = Math.max(m.metalness ?? 0.9, 0.89);
    } else {
      m.envMapIntensity = 1.95;
      m.emissiveIntensity = 2.3;
    }
  });

  if (kind === 'gauntlet') {
    const stoneSpecs = [
      { id: 'power', color: '#B43CFF', pos: [-0.612, 0.480, -0.188], scale: [0.052, 0.068, 0.038] },
      { id: 'reality', color: '#FF2948', pos: [-0.339, 0.527, -0.272], scale: [0.058, 0.076, 0.042] },
      { id: 'space', color: '#249EFF', pos: [-0.018, 0.551, -0.254], scale: [0.058, 0.076, 0.042] },
      { id: 'soul', color: '#FF881C', pos: [0.256, 0.527, -0.188], scale: [0.056, 0.074, 0.040] },
      { id: 'mind', color: '#FFD426', pos: [-0.172, 0.124, -0.378], scale: [0.102, 0.138, 0.056] },
      { id: 'time', color: '#1CF56E', pos: [0.660, 0.006, -0.162], scale: [0.050, 0.066, 0.038] },
    ];
    const gemGeo = new THREE.OctahedronGeometry(1, 1);
    for (const st of stoneSpecs) {
      const gemMat = new THREE.MeshPhysicalMaterial({
        color: st.color,
        emissive: st.color,
        emissiveIntensity: 1.38,
        roughness: 0.08,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      });
      const gem = new THREE.Mesh(gemGeo, gemMat);
      gem.position.set(st.pos[0], st.pos[1], st.pos[2]);
      gem.scale.set(st.scale[0], st.scale[1], st.scale[2]);
      gem.userData = { stoneId: st.id, baseColor: st.color, baseScale: st.scale };
      root.add(gem);
      extras.push(gem);
    }
  }
  return extras;
}
