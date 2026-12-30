/**
 * @file bifrost-shaders.js
 * @brief Shaders Three.js GLSL : Pont Arc-en-Ciel cristallin, lignes de lumiere Bifrost (Thor Ragnarok),
 *        galerie cylindrique 360 degres d'ouvertures 2026 et amelioration PBR 3D du Gant + Stormbreaker.
 */

/**
 * @brief Cree le Pont Arc-en-Ciel cristallin facette qui s'etire horizontalement sous l'observateur.
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @return {{mesh: import('../vendor/three/three.module.min.js').Mesh, update: (t: number, speed: number) => void}} Pont 3D.
 */
export function createRainbowBridgeMesh(THREE) {
  const geo = new THREE.PlaneGeometry(3.5, 110, 14, 140);
  geo.rotateX(-Math.PI * 0.5);

  const uniforms = {
    uTime: { value: 0 },
    uSpeed: { value: 1.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uSpeed;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      vec3 prismPalette(float t) {
        vec3 a = vec3(0.48, 0.52, 0.56);
        vec3 b = vec3(0.50, 0.48, 0.46);
        vec3 c = vec3(1.0, 1.0, 1.0);
        vec3 d = vec3(0.00, 0.30, 0.62);
        return a + b * cos(6.28318 * (c * t + d));
      }

      void main() {
        float flow = vUv.y * 26.0 - uTime * (1.8 * uSpeed);
        float ux = (vUv.x - 0.5) * 2.0;

        // Facettes triangulaires / losanges cristallins du pont Asgardien
        float d1 = abs(fract((ux * 2.2 + flow) * 0.5) - 0.5);
        float d2 = abs(fract((ux * 2.2 - flow) * 0.5) - 0.5);
        float facetEdge = smoothstep(0.045, 0.006, min(d1, d2));
        float facetCell = sin((ux * 3.1 + flow) * 3.14159) * cos((ux * 3.1 - flow) * 3.14159);

        // Bandes spectrales longitudinales (emeraude, cyan, or, magenta, blanc)
        float specPhase = ux * 0.85 + facetCell * 0.14 - uTime * 0.35;
        vec3 rainbow = prismPalette(specPhase);

        // Verre sombre refractif + veines lumineuses rapides
        float streak = pow(0.5 + 0.5 * sin(ux * 18.0 + sin(flow * 0.7) * 1.5), 4.0);
        float pulse = 0.55 + 0.45 * sin(flow * 1.4 - uTime * 4.5);
        vec3 col = rainbow * (0.34 + 0.72 * streak * pulse) + rainbow * facetEdge * 1.15;

        // Bordures cristallines brillantes sur les deux rives du pont
        float border = smoothstep(0.76, 0.98, abs(ux)) * smoothstep(1.0, 0.95, abs(ux));
        col += vec3(0.75, 0.95, 1.0) * border * 1.35;

        // Fondu doux a l'horizon lointain
        float distFade = smoothstep(1.0, 0.06, vUv.y) * smoothstep(0.0, 0.05, vUv.y);
        float alpha = clamp((0.62 + 0.30 * facetEdge + 0.25 * border) * distFade, 0.0, 0.96);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, -1.45, -42);
  return {
    mesh,
    update(t, speed = 1.0) {
      uniforms.uTime.value = t;
      uniforms.uSpeed.value = speed;
    },
  };
}

/**
 * @brief Cree les lignes de lumiere paralleles ultra-rapides du Bifrost (style Thor: Ragnarok : emeraude, cyan, blanc, or, magenta).
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @param {boolean} isMobile Adapte la densite sur mobile.
 * @return {{group: import('../vendor/three/three.module.min.js').Group, update: (dt: number, t: number, speed: number) => void}} Faisceaux.
 */
export function createBifrostLightStreams(THREE, isMobile) {
  const group = new THREE.Group();

  // 1. Paroi cylindrique externe a stries paralleles anisotropes GLSL (effet film Thor Ragnarok !)
  const wallGeo = new THREE.CylinderGeometry(13.5, 13.5, 120, 48, 1, true);
  wallGeo.rotateX(Math.PI * 0.5);
  const wallUni = { uTime: { value: 0 }, uSpeed: { value: 1.0 } };
  const wallMat = new THREE.ShaderMaterial({
    uniforms: wallUni,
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
        // Dominante vert emeraude, cyan, blanc chaud, ambre et touches magenta (comme la reference !)
        vec3 c0 = vec3(0.06, 0.92, 0.54);
        vec3 c1 = vec3(0.12, 0.84, 1.00);
        vec3 c2 = vec3(1.00, 0.96, 0.86);
        vec3 c3 = vec3(1.00, 0.62, 0.18);
        vec3 c4 = vec3(0.86, 0.20, 0.64);
        float s = fract(t) * 5.0;
        if (s < 1.0) return mix(c0, c1, s);
        if (s < 2.0) return mix(c1, c2, s - 1.0);
        if (s < 3.0) return mix(c2, c3, s - 2.0);
        if (s < 4.0) return mix(c3, c4, s - 3.0);
        return mix(c4, c0, s - 4.0);
      }

      void main() {
        // vUv.x = angle autour du cylindre, vUv.y = axe longitudinal Z
        float ang = vUv.x * 38.0;
        float zFlow = vUv.y * 3.5 - uTime * (1.65 * uSpeed);

        float n1 = noise(vec2(ang * 1.4, zFlow));
        float n2 = noise(vec2(ang * 4.2, zFlow * 1.8));
        float razor = pow(abs(sin(ang * 4.5 + n1 * 2.2)), 14.0);
        float broad = pow(n1 * 0.65 + n2 * 0.35, 3.4);

        float intensity = broad * 0.85 + razor * 1.35;
        vec3 col = ragnarokSpectrum(vUv.x * 3.0 + n1 * 0.35);

        // Laisse le zenith et le centre profonds (espace noir etoile visible entre les rayons !)
        float endFade = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        gl_FragColor = vec4(col * intensity * endFade * 0.72, clamp(intensity * endFade * 0.65, 0.0, 0.85));
      }
    `,
  });
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.z = -36;
  group.add(wall);

  // 2. Rayons laser 3D individuels flottant pres des portails pour la vraie parallaxe 3D !
  const count = isMobile ? 64 : 130;
  const beamGeo = new THREE.PlaneGeometry(0.055, 16.0);
  beamGeo.rotateX(Math.PI * 0.5);
  const palette = ['#2BFF98', '#26E6FF', '#FFF8EA', '#FFB340', '#FF4FA3', '#52A8FF'];
  const beams = [];

  for (let i = 0; i < count; i += 1) {
    const theta = Math.random() * Math.PI * 2;
    const rad = 4.2 + Math.random() * 7.8;
    // Degage le couloir central du pont arc-en-ciel
    if (Math.abs(Math.cos(theta) * rad) < 2.2 && Math.sin(theta) * rad < 0.5) continue;
    const mat = new THREE.MeshBasicMaterial({
      color: palette[i % palette.length],
      transparent: true,
      opacity: 0.35 + Math.random() * 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(beamGeo, mat);
    m.position.set(Math.cos(theta) * rad, Math.sin(theta) * rad * 0.72 + 0.6, -Math.random() * 88);
    m.rotation.z = theta;
    const spd = 26 + Math.random() * 38;
    group.add(m);
    beams.push({ mesh: m, spd });
  }

  return {
    group,
    update(dt, t, speed = 1.0) {
      wallUni.uTime.value = t;
      wallUni.uSpeed.value = speed;
      for (const b of beams) {
        b.mesh.position.z += b.spd * speed * dt;
        if (b.mesh.position.z > 14) {
          b.mesh.position.z = -84 - Math.random() * 14;
        }
      }
    },
  };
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

  // Fond spatial illustratif vibrant propre a chaque evenement de 2026
  const grad = ctx.createLinearGradient(0, 0, 768, 480);
  grad.addColorStop(0, ev.c1);
  grad.addColorStop(0.55, '#071126');
  grad.addColorStop(1, ev.c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 480);

  // Etoiles fines + nebuleuse lumineuse interne (style concept art 2026 MAJOR EVENTS)
  for (let s = 0; s < 48; s += 1) {
    const sx = ((s * 173 + idx * 97) % 720) + 24;
    const sy = ((s * 113 + idx * 53) % 300) + 28;
    const sr = (s % 3) * 0.8 + 0.9;
    ctx.fillStyle = s % 4 === 0 ? ev.accent : 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  const rad = ctx.createRadialGradient(520, 195, 10, 520, 195, 250);
  rad.addColorStop(0, 'rgba(255, 252, 240, 0.95)');
  rad.addColorStop(0.24, `${ev.accent}CC`);
  rad.addColorStop(0.62, `${ev.c2}44`);
  rad.addColorStop(1, 'rgba(6, 11, 24, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 768, 480);

  // Courbe planetaire / onde d'horizon + faisceaux lumineux distinctifs selon l'evenement
  ctx.save();
  ctx.strokeStyle = `${ev.accent}AA`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(520, 430, 250 + (idx % 3) * 22, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();

  for (let k = 0; k < 6; k += 1) {
    const ang = -0.85 + k * 0.32 + (idx % 2) * 0.1;
    ctx.strokeStyle = k % 2 === 0 ? 'rgba(255,255,255,0.34)' : `${ev.accent}66`;
    ctx.lineWidth = k === 2 ? 3 : 1.4;
    ctx.beginPath();
    ctx.moveTo(520, 195);
    ctx.lineTo(520 + Math.cos(ang) * 260, 195 + Math.sin(ang) * 210);
    ctx.stroke();
  }
  ctx.restore();

  // Voile sombre de lisibilite bas-gauche
  const dark = ctx.createLinearGradient(0, 170, 0, 480);
  dark.addColorStop(0, 'rgba(4, 8, 18, 0.05)');
  dark.addColorStop(1, 'rgba(4, 8, 18, 0.86)');
  ctx.fillStyle = dark;
  ctx.fillRect(0, 170, 768, 310);

  // Cadre holographique Asgardien fin a coins biseautes/arrondis
  ctx.strokeStyle = ev.accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 740, 452);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(26, 26, 716, 428);

  // Cartouche superieur "2026 · EVENEMENT"
  ctx.fillStyle = 'rgba(6, 12, 26, 0.82)';
  ctx.fillRect(36, 36, 250, 42);
  ctx.strokeStyle = ev.accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, 250, 42);

  ctx.fillStyle = ev.accent;
  ctx.font = '700 18px "DM Sans", system-ui, sans-serif';
  ctx.fillText(ev.badge, 52, 63);

  // Numero monumental discret en haut a droite
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.font = '700 54px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(`0${idx + 1}`, 664, 82);

  // Titre & appel a traverser l'ouverture
  ctx.fillStyle = '#F6F9FF';
  ctx.font = '700 40px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(ev.title, 42, 372);

  ctx.fillStyle = '#D5E4FA';
  ctx.font = '500 20px "DM Sans", system-ui, sans-serif';
  ctx.fillText(`${ev.date}  ·  Cliquer pour entrer dans l'ouverture →`, 42, 414);

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @brief Cree la Galerie Cylindrique 360 degres d'ouvertures incurvees autour de l'observateur central.
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @param {ReadonlyArray<object>} events Liste EVENTS_2026.
 * @return {{group: import('../vendor/three/three.module.min.js').Group, portals: Array<object>, update: (t: number, velocity: number, hoveredId: string|null) => void}} Anneau 3D.
 */
export function createCurvedPortalRing(THREE, events) {
  const group = new THREE.Group();
  const radius = 7.4;
  const portals = [];

  for (let i = 0; i < events.length; i += 1) {
    const ev = events[i];
    // Repartition cylindrique panoramique autour de l'observateur + double hauteur subtile comme sur le concept art !
    const angle = (i / events.length) * Math.PI * 2 + 0.38;
    const rowY = i % 2 === 0 ? 0.55 : 2.15;

    const geo = new THREE.PlaneGeometry(3.8, 2.38, 28, 18);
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
          // Courbure cylindrique concave naturelle face a l'observateur au centre !
          float bend = (p.x * p.x) / (2.0 * uRadius);
          p.z += bend;
          // Deformation cinetique Awwwards liee a la vitesse de rotation + zoom doux au survol
          p.y += sin(uv.x * 3.14159) * uVelocity * 0.45;
          p.z += uHover * 0.42;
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
          // Lueur d'ouverture dimensionnelle sur les bords quand on cible le portail
          float edgeX = min(vUv.x, 1.0 - vUv.x);
          float edgeY = min(vUv.y, 1.0 - vUv.y);
          float rim = smoothstep(0.06, 0.0, min(edgeX, edgeY));
          vec3 glow = vec3(0.28, 0.92, 1.0) * rim * (0.35 + 0.85 * uHover + 0.15 * sin(uTime * 4.0));
          gl_FragColor = vec4(texel.rgb + glow, 0.95);
        }
      `,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(Math.sin(angle) * radius, rowY, -Math.cos(angle) * radius);
    // Oriente chaque ouverture incurvee vers l'observateur au centre (0, rowY, 0) !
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
 * @brief Construit la silhouette 3D complete de l'observateur debout sur le pont arc-en-ciel (vue 3e personne de dos).
 * @param {typeof import('../vendor/three/three.module.min.js')} THREE Instance Three.js.
 * @return {import('../vendor/three/three.module.min.js').Group} Avatar central.
 */
export function createCenterObserver(THREE) {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({
    color: '#070B14',
    roughness: 0.82,
    metalness: 0.06,
    emissive: '#061220',
    emissiveIntensity: 0.22,
  });

  // Torse & veste ajustee avec contour retro-eclaire par le pont
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.50, 8, 16), darkMat);
  torso.scale.set(1.22, 1.0, 0.68);
  torso.position.set(0, 0.18, 0);
  g.add(torso);

  // Tete qui regarde le cylindre d'ouvertures
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 16), darkMat);
  head.scale.set(0.92, 1.08, 0.96);
  head.position.set(0, 0.70, 0);
  head.name = 'Observer_Head';
  g.add(head);

  // Bras detendus de chaque cote
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.45, 6, 12), darkMat);
    arm.position.set(side * 0.32, 0.16, 0.02);
    arm.rotation.z = side * 0.13;
    g.add(arm);

    // Jambes plantees sur le pont cristallin (au-dessus de la banniere UI !)
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.58, 6, 12), darkMat);
    leg.position.set(side * 0.13, -0.48, 0);
    g.add(leg);
  }

  g.scale.setScalar(0.86);
  g.position.set(0, -0.48, 0.85);
  return g;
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
      m.envMapIntensity = 1.75;
      m.roughness = Math.min(m.roughness ?? 0.35, 0.36);
      m.metalness = Math.max(m.metalness ?? 0.9, 0.88);
    } else {
      m.envMapIntensity = 1.9;
      m.emissiveIntensity = 2.2;
    }
  });

  if (kind === 'gauntlet') {
    // Coordonnees locales glTF exactes resolues sur le maillage 1:1 (face dorsale -Z en Y-up glTF)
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
        emissiveIntensity: 1.35,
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
