/**
 * @file bifrost-world.js
 * @brief Monde 3D Three.js complet a narration cinematographique :
 *        1) Clairiere au clair de lune, vrais humains 3D MakeHuman & Stormbreaker 2K HDR + Frappe verticale du Bifrost,
 *        2) Pont Arc-en-Ciel 3D cristallin + Observateur humain 3D + Flux Ragnarok + Cylindre 360 d'Ouvertures 2026,
 *        3) Sceau Asgardien 1:1 brule dans la neige + Vapeur/Braises + Aurore Boreale + Gant 2K HDR -> Snap & Faille 2027.
 */

import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { RoomEnvironment } from '../vendor/three/environments/RoomEnvironment.js';
import { PERF_LIMITS } from './config.js';
import { clamp } from './timeline.js';
import { EVENTS_2026 } from './events-2026.js';
import {
  createRainbowBridgeMesh,
  createBifrostLightStreams,
  createVerticalBifrostColumn,
  createAsgardianGroundSeal,
  createCurvedPortalRing,
  enhanceMarvelPropInThree,
} from './bifrost-shaders.js';

/**
 * @brief Cree un double rideau d'Aurore Boreale ondulante GLSL (emeraude + violet astral) au-dessus de la clairiere.
 * @return {{mesh: THREE.Mesh, update: (t: number) => void}} Aurore 3D.
 */
function createAuroraCurtain() {
  const geo = new THREE.CylinderGeometry(24, 29, 14, 72, 1, true, Math.PI * 0.58, Math.PI * 0.84);
  const uni = { uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.x += sin(uv.x * 15.0 + uTime * 0.65) * 1.25;
        p.z += cos(uv.x * 12.0 - uTime * 0.48) * 1.05;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float b1 = 0.5 + 0.5 * sin(vUv.x * 38.0 + sin(vUv.y * 5.5 + uTime * 0.85) * 3.2);
        float b2 = 0.5 + 0.5 * cos(vUv.x * 21.0 - uTime * 0.55);
        float curtain = (pow(b1, 2.2) * 0.8 + b2 * 0.25) * smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        vec3 emerald = vec3(0.08, 0.96, 0.58);
        vec3 cyan = vec3(0.16, 0.82, 1.00);
        vec3 violet = vec3(0.62, 0.24, 1.00);
        vec3 col = mix(mix(emerald, cyan, b2 * 0.45), violet, smoothstep(0.22, 0.86, vUv.y));
        gl_FragColor = vec4(col * curtain * 0.95, clamp(curtain * 0.78, 0.0, 0.9));
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 11.2, -3);
  return { mesh, update: (t) => { uni.uTime.value = t; } };
}

/**
 * @brief Cree les braises et volutes de vapeur qui s'elevent du Sceau Asgardien brule dans la neige.
 * @param {boolean} isMobile Adapte le nombre de particules.
 * @return {{points: THREE.Points, update: (dt: number, active: boolean) => void}} Particules 3D.
 */
function createSealEmbersAndMist(isMobile) {
  const count = isMobile ? 55 : 110;
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const r = 0.35 + Math.random() * 3.3;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = 0.25 + Math.random() * 2.2;
    pos[i * 3 + 2] = 4.65 + Math.sin(a) * r;
    vel[i] = 0.42 + Math.random() * 0.72;
  }
  const spr = document.createElement('canvas');
  spr.width = 32;
  spr.height = 32;
  const sctx = spr.getContext('2d');
  const rg = sctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  rg.addColorStop(0, 'rgba(255, 244, 200, 1)');
  rg.addColorStop(0.45, 'rgba(255, 176, 64, 0.65)');
  rg.addColorStop(1, 'rgba(255, 120, 20, 0)');
  sctx.fillStyle = rg;
  sctx.fillRect(0, 0, 32, 32);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(spr),
    color: '#FFE09E',
    size: 0.16,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.visible = false;

  return {
    points,
    update(dt, active) {
      points.visible = active;
      if (!active) return;
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i += 1) {
        arr[i * 3 + 1] += vel[i] * dt;
        if (arr[i * 3 + 1] > 2.8) {
          const a = Math.random() * Math.PI * 2;
          const r = 0.35 + Math.random() * 3.45;
          arr[i * 3] = Math.cos(a) * r;
          arr[i * 3 + 1] = 0.10;
          arr[i * 3 + 2] = 3.65 + Math.sin(a) * r;
        }
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/**
 * @brief Initialise le monde WebGL Three.js multi-actes (Stormbreaker -> Bifrost Cylindrique -> Sceau & Gant Snap -> Cartes).
 * @param {HTMLCanvasElement|null} canvas Canvas WebGL.
 * @param {{onReady?: () => void, onError?: (e: unknown) => void, onOpenEvent?: (ev: object) => void, onPhaseChange?: (phase: string) => void}} callbacks Hooks UI.
 * @return {object|null} API de controle du monde 3D.
 */
export function createBifrostWorld(canvas, callbacks = {}) {
  if (!canvas) return null;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (err) {
    callbacks.onError?.(err);
    return null;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#030610');
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(48, 1, 0.15, 220);
  const isMobileInit = window.innerWidth < PERF_LIMITS.mobileBreakpoint;

  const worldClearing = new THREE.Group();
  const worldBifrost = new THREE.Group();
  worldBifrost.visible = false;
  scene.add(worldClearing, worldBifrost);

  // Eclairage nocturne contraste (clair de lune bleute + chaleur ambre du pavillon + lueur Bifrost)
  const hemi = new THREE.HemisphereLight('#5884D8', '#080F22', 0.48);
  const keyLight = new THREE.DirectionalLight('#B8D0FF', 0.82);
  keyLight.position.set(5, 11, 9);
  const pavilionWarm = new THREE.PointLight('#FFA648', 28, 18, 1.4);
  pavilionWarm.position.set(0, 2.3, -4.4);
  const rimCyan = new THREE.PointLight('#26E6FF', 26, 26, 1.4);
  rimCyan.position.set(1.55, 2.5, 5.4);
  const sealGoldLight = new THREE.PointLight('#FFA834', 0, 14, 1.4);
  sealGoldLight.position.set(0, 1.2, 3.65);
  scene.add(hemi, keyLight, pavilionWarm, rimCyan, sealGoldLight);

  // Etoiles profondes
  const starCount = isMobileInit ? 520 : 1150;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const r = 45 + Math.random() * 52;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = Math.abs(r * Math.cos(ph)) * 0.82 + 1;
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#E8F2FF', size: 0.28, transparent: true, opacity: 0.9 })));

  // --- MONDE 1 & 3 : CLAIRIERE, SCEAU ASGARDIEN 1:1, COLONNE BIFROST, AURORE, STORMBREAKER & GANT ---
  const aurora = createAuroraCurtain();
  aurora.mesh.visible = false;
  const groundSeal = createAsgardianGroundSeal(THREE, maxAniso);
  groundSeal.mesh.visible = false;
  const sealEmbers = createSealEmbersAndMist(isMobileInit);
  const verticalBifrost = createVerticalBifrostColumn(THREE);
  verticalBifrost.group.visible = false;
  worldClearing.add(aurora.mesh, groundSeal.mesh, sealEmbers.points, verticalBifrost.group);

  // Halo runique discret sous Stormbreaker en Acte 1
  const axeBeacon = new THREE.Mesh(
    new THREE.RingGeometry(0.52, 0.72, 40),
    new THREE.MeshBasicMaterial({ color: '#26E6FF', transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  );
  axeBeacon.rotation.x = -Math.PI * 0.5;
  axeBeacon.position.set(1.55, 0.10, 5.1);
  worldClearing.add(axeBeacon);

  // Faille blanche 3D ouverte dans le ciel apres le Snap !
  const snapRift = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.4, 1),
    new THREE.MeshBasicMaterial({ color: '#FFFDF6', transparent: true, opacity: 0.94 }),
  );
  snapRift.scale.set(2.6, 0.54, 0.25);
  snapRift.position.set(0, 3.85, 3.0);
  snapRift.visible = false;
  worldClearing.add(snapRift);

  // --- MONDE 2 : PONT ARC-EN-CIEL 3D + FLUX RAGNAROK + OBSERVATEUR HUMAIN + CYLINDRE 360 ---
  const rainbowBridge = createRainbowBridgeMesh(THREE);
  const lightStreams = createBifrostLightStreams(THREE, isMobileInit);
  const portalRing = createCurvedPortalRing(THREE, EVENTS_2026);
  const observerAnchor = new THREE.Group();
  observerAnchor.position.set(0, -1.43, -0.35);
  const observerRimLight = new THREE.PointLight('#38F2FF', 3.2, 4.5, 1.6);
  observerRimLight.position.set(0, 1.25, -0.95);
  observerAnchor.add(observerRimLight);
  worldBifrost.add(rainbowBridge.mesh, lightStreams.group, portalRing.group, observerAnchor);

  const state = {
    disposed: false,
    phase: 'CHALET_AXE',
    phaseTime: 0,
    yaw: 0,
    targetYaw: 0,
    yawVelocity: 0,
    pitch: 0.04,
    targetPitch: 0.04,
    forwardOffset: 0,
    hoveredPortalId: null,
    divingPortal: null,
    stormbreaker: null,
    gauntlet: null,
    gauntletGems: [],
    humanObserver: null,
    activeStoneId: null,
    snapAnim: 0,
    snapping: false,
    showcaseAngle: Math.PI + 0.26,
    width: window.innerWidth,
    height: window.innerHeight,
  };

  const loader = new GLTFLoader();
  let readyFired = false;
  const markReady = () => {
    if (!readyFired) {
      readyFired = true;
      callbacks.onReady?.();
    }
  };

  loader.load('/assets/scene-nouvel-an.glb', (gltf) => {
    if (state.disposed) return;
    gltf.scene.traverse((o) => {
      if (o.name.startsWith('Num_')) o.visible = false;
      if (o.isMesh && o.material) {
        // Garde la neige bleutee au clair de lune (sans surexposition IBL blanche !)
        o.material.envMapIntensity = 0.18;
      }
    });
    worldClearing.add(gltf.scene);
    markReady();
  }, undefined, (e) => callbacks.onError?.(e));

  loader.load('/assets/human-observer.glb', (gltf) => {
    if (state.disposed) return;
    const obs = gltf.scene;
    // Oriente le vrai humain 3D de dos face a l'horizon du Pont Arc-en-Ciel (-Z) !
    obs.rotation.y = Math.PI;
    obs.scale.setScalar(0.92);
    obs.traverse((o) => {
      if (o.isMesh && o.material) {
        o.material.envMapIntensity = 0.20;
      }
    });
    state.humanObserver = obs;
    observerAnchor.add(obs);
  });

  loader.load('/assets/stormbreaker.glb', (gltf) => {
    if (state.disposed) return;
    const sb = gltf.scene;
    enhanceMarvelPropInThree(THREE, sb, 'stormbreaker', maxAniso);
    sb.scale.setScalar(0.72);
    sb.position.set(1.55, 1.18, 5.1);
    sb.rotation.set(0.14, -0.45, 0.24);
    state.stormbreaker = sb;
    worldClearing.add(sb);
  });

  loader.load('/assets/infinity-gauntlet.glb', (gltf) => {
    if (state.disposed) return;
    const gt = gltf.scene;
    state.gauntletGems = enhanceMarvelPropInThree(THREE, gt, 'gauntlet', maxAniso);
    gt.scale.setScalar(0.62);
    gt.position.set(0.22, 2.12, 5.95);
    gt.visible = false;
    state.gauntlet = gt;
    worldClearing.add(gt);
  });

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const setPhase = (nextPhase) => {
    state.phase = nextPhase;
    state.phaseTime = 0;
    state.divingPortal = null;

    const inBifrost = nextPhase === 'BIFROST_GALLERY' || nextPhase === 'PORTAL_DIVE';
    worldBifrost.visible = inBifrost;
    worldClearing.visible = !inBifrost;

    const postLanding = nextPhase === 'AURORA_GAUNTLET' || nextPhase === 'SNAP_WHITE';
    aurora.mesh.visible = postLanding;
    groundSeal.mesh.visible = postLanding || nextPhase === 'SUMMON_WALK';
    snapRift.visible = nextPhase === 'SNAP_WHITE';
    axeBeacon.visible = nextPhase === 'CHALET_AXE';
    verticalBifrost.group.visible = nextPhase === 'SUMMON_WALK' || nextPhase === 'AURORA_GAUNTLET';

    if (nextPhase === 'SUMMON_WALK') {
      groundSeal.placeAt(1.55, 5.1, 0.54);
      verticalBifrost.group.position.set(1.55, 0, 5.1);
    } else if (postLanding) {
      groundSeal.placeAt(0, 4.45, 1.0);
      verticalBifrost.group.position.set(0, 0, 4.45);
    }

    if (state.stormbreaker) {
      if (postLanding) {
        // Stormbreaker plante au bord du Sceau Asgardien brule (exactement comme sur le concept art !)
        state.stormbreaker.position.set(-2.05, 1.15, 4.15);
        state.stormbreaker.rotation.set(0.12, 0.48, -0.26);
      } else {
        state.stormbreaker.position.set(1.55, 1.18, 5.1);
        state.stormbreaker.rotation.set(0.14, -0.45, 0.24);
      }
    }
    if (state.gauntlet) {
      state.gauntlet.visible = postLanding;
    }
    sealGoldLight.intensity = postLanding ? 24 : 0;
    callbacks.onPhaseChange?.(nextPhase);
  };

  const resize = (w, h) => {
    state.width = Math.max(1, w);
    state.height = Math.max(1, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PERF_LIMITS.maxDpr));
    renderer.setSize(state.width, state.height, false);
    camera.aspect = state.width / state.height;
    camera.fov = state.width < 560 ? 60 : 48;
    camera.updateProjectionMatrix();
  };

  const rotateView = (dx, dy) => {
    state.targetYaw += dx * 0.0045;
    state.yawVelocity = clamp(dx * 0.012, -0.65, 0.65);
    state.targetPitch = clamp(state.targetPitch + dy * 0.0025, -0.22, 0.34);
    if (state.phase === 'AURORA_GAUNTLET') {
      state.showcaseAngle += dx * 0.008;
    }
  };

  const advanceBridge = (delta) => {
    state.forwardOffset = clamp(state.forwardOffset + delta * 0.015, -3.5, 4.5);
  };

  const pickAt = (clientX, clientY, isClick = false) => {
    ndc.x = (clientX / state.width) * 2 - 1;
    ndc.y = -(clientY / state.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    if (state.phase === 'CHALET_AXE' && state.stormbreaker) {
      const hits = raycaster.intersectObject(state.stormbreaker, true);
      if (isClick && (hits.length > 0 || Math.hypot(ndc.x - 0.25, ndc.y + 0.15) < 0.38)) {
        setPhase('SUMMON_WALK');
        return true;
      }
      return hits.length > 0;
    }

    if (state.phase === 'BIFROST_GALLERY') {
      const meshes = portalRing.portals.map((p) => p.mesh);
      const hits = raycaster.intersectObjects(meshes, false);
      const hitEv = hits.length > 0 ? hits[0].object.userData.portalEvent : null;
      state.hoveredPortalId = hitEv ? hitEv.id : null;
      if (isClick && hitEv) {
        state.divingPortal = hits[0].object;
        state.phase = 'PORTAL_DIVE';
        state.phaseTime = 0;
        callbacks.onOpenEvent?.(hitEv);
        return true;
      }
      return Boolean(hitEv);
    }

    if (state.phase === 'AURORA_GAUNTLET' && state.gauntlet && isClick) {
      const hits = raycaster.intersectObject(state.gauntlet, true);
      if (hits.length > 0) {
        triggerSnap();
        return true;
      }
    }
    return false;
  };

  const triggerSnap = () => {
    if (state.snapping) return;
    state.snapping = true;
    state.snapAnim = 0;
    if (state.phase !== 'AURORA_GAUNTLET') setPhase('AURORA_GAUNTLET');
  };

  const highlightStone = (stoneId) => {
    state.activeStoneId = stoneId;
  };

  const exitPortalDive = () => {
    if (state.phase === 'PORTAL_DIVE') {
      state.phase = 'BIFROST_GALLERY';
      state.divingPortal = null;
    }
  };

  const update = (dt, clockSec) => {
    if (state.disposed) return;
    state.phaseTime += dt;

    // 1. Acte I : Minuit moins une a l'Abri — Stormbreaker vibre dans la neige au clair de lune
    if (state.phase === 'CHALET_AXE') {
      camera.position.set(Math.sin(clockSec * 0.32) * 0.32, 2.08, 10.9);
      camera.lookAt(0.65, 1.42, 2.4);
      axeBeacon.scale.setScalar(1 + 0.14 * Math.sin(clockSec * 3.8));
      rimCyan.position.set(1.55, 2.1, 5.3);
      rimCyan.intensity = 22 + 9 * Math.sin(clockSec * 5.0);
      sealEmbers.update(dt, false);
    }

    // 2. Appel & Frappe verticale du Bifrost : gravure radiale du Sceau dans la neige !
    if (state.phase === 'SUMMON_WALK') {
      const walkU = clamp(state.phaseTime / 1.4, 0, 1);
      const beamU = clamp((state.phaseTime - 0.38) / 1.85, 0, 1);
      const stepBob = walkU < 1 ? Math.sin(state.phaseTime * 11.0) * 0.06 : 0;

      camera.position.set(
        THREE.MathUtils.lerp(0, 1.28, walkU),
        THREE.MathUtils.lerp(2.08, 1.82, walkU) + stepBob,
        THREE.MathUtils.lerp(10.9, 7.1, walkU),
      );
      camera.lookAt(1.55, 1.45 + beamU * 2.3, 5.1);

      verticalBifrost.update(clockSec, Math.sin(beamU * Math.PI * 0.5) * 1.15);
      groundSeal.update(clockSec, clamp((state.phaseTime - 0.55) / 1.5, 0, 1));
      sealEmbers.update(dt, beamU > 0.25);
      rimCyan.intensity = 26 + beamU * 115;
      sealGoldLight.intensity = beamU * 28;

      if (state.stormbreaker && walkU > 0.68) {
        const lift = clamp((state.phaseTime - 1.05) / 1.45, 0, 1);
        state.stormbreaker.position.y = 1.18 + lift * 1.15;
        state.stormbreaker.rotation.z = 0.24 - lift * 0.24;
      }
      if (state.phaseTime >= 2.75) {
        setPhase('BIFROST_GALLERY');
      }
    }

    // 3. Acte II : Pont Arc-en-Ciel 3D + Observateur Humain MakeHuman + Flux Ragnarok + Cylindre 360
    if (state.phase === 'BIFROST_GALLERY' || state.phase === 'PORTAL_DIVE') {
      state.yaw += (state.targetYaw - state.yaw) * Math.min(1, dt * 6.5);
      state.pitch += (state.targetPitch - state.pitch) * Math.min(1, dt * 6.5);
      state.yawVelocity *= Math.pow(0.06, dt);

      const speedBoost = state.phase === 'PORTAL_DIVE' ? 2.6 : 1.0;
      rainbowBridge.update(clockSec, speedBoost);
      lightStreams.update(dt, clockSec, speedBoost);
      portalRing.update(clockSec, state.yawVelocity, state.hoveredPortalId);
      portalRing.group.rotation.y = state.yaw;

      // Respiration humaine subtile & orientation naturelle de l'observateur vers la rotation 360
      observerAnchor.rotation.y = clamp(-state.yawVelocity * 0.35, -0.26, 0.26);
      observerAnchor.position.y = -1.43 + Math.sin(clockSec * 2.1) * 0.012;

      if (state.phase === 'PORTAL_DIVE' && state.divingPortal) {
        const wp = new THREE.Vector3();
        state.divingPortal.getWorldPosition(wp);
        const u = clamp(state.phaseTime / 0.85, 0, 1);
        const ease = u * u * (3 - 2 * u);
        camera.position.lerpVectors(new THREE.Vector3(0, 0.48, 5.1), wp.clone().multiplyScalar(0.52), ease);
        camera.lookAt(wp);
      } else {
        camera.position.set(0, 0.48 + state.pitch * 0.85, 5.1 - state.forwardOffset * 0.45);
        camera.lookAt(0, 0.38 + state.pitch * 2.1, -12);
      }
    }

    // 4. Acte III & IV : Atterrissage Bifrost, Sceau Asgardien 1:1 brule, Aurore, Gant 2K HDR & SNAP
    if (state.phase === 'AURORA_GAUNTLET' || state.phase === 'SNAP_WHITE') {
      aurora.update(clockSec);

      // A l'atterrissage (0..1.7s), le faisceau arc-en-ciel du Bifrost acheve de graver le Sceau Asgardien puis se dissipe vers le ciel !
      const landReveal = state.phase === 'SNAP_WHITE' ? 1.0 : clamp(0.28 + state.phaseTime / 1.15, 0, 1);
      const landBeamFade = state.phase === 'AURORA_GAUNTLET' ? clamp(1.0 - state.phaseTime / 1.65, 0, 1) : 0;
      verticalBifrost.group.visible = landBeamFade > 0.01;
      if (landBeamFade > 0.01) verticalBifrost.update(clockSec, landBeamFade * 0.95);

      groundSeal.update(clockSec, landReveal);
      sealEmbers.update(dt, true);

      if (snapRift.visible) {
        snapRift.rotation.z = Math.sin(clockSec * 1.4) * 0.06;
        snapRift.scale.set(2.6 + 0.25 * Math.sin(clockSec * 3.0), 0.54 + 0.08 * Math.cos(clockSec * 2.5), 0.25);
      }

      // Angle camera legerement plongeant pour admirer tout le Sceau Asgardien brule au sol + Gant + Stormbreaker + Amis !
      camera.position.set(Math.sin(clockSec * 0.24) * 0.24, 2.48, 9.55);
      camera.lookAt(0, 1.58, 4.1);

      if (state.gauntlet) {
        const targetGx = state.phase === 'SNAP_WHITE' ? (state.width < 680 ? 0 : -2.35) : 0.35;
        const targetGz = state.phase === 'SNAP_WHITE' ? 4.8 : 5.95;
        state.gauntlet.position.x += (targetGx - state.gauntlet.position.x) * Math.min(1, dt * 5.0);
        state.gauntlet.position.z += (targetGz - state.gauntlet.position.z) * Math.min(1, dt * 5.0);
        state.gauntlet.position.y = 2.08 + Math.sin(clockSec * 1.9) * 0.06;
        state.gauntlet.rotation.y = state.showcaseAngle + Math.sin(clockSec * 0.65) * 0.20;

        for (const gem of state.gauntletGems) {
          const isAct = state.activeStoneId === gem.userData.stoneId;
          gem.material.emissiveIntensity = isAct ? 6.8 : 1.38 + 0.45 * Math.sin(clockSec * 4.0);
          const sc = isAct ? 1.44 : 1.0;
          const bs = gem.userData.baseScale || [0.06, 0.075, 0.042];
          gem.scale.set(bs[0] * sc, bs[1] * sc, bs[2] * sc);
        }

        if (state.snapping) {
          state.snapAnim += dt;
          const u = clamp(state.snapAnim / 0.85, 0, 1);
          state.gauntlet.rotation.z = Math.sin(u * Math.PI * 2.0) * 0.38;
          state.gauntlet.scale.setScalar(0.62 * (1 + Math.sin(u * Math.PI) * 0.18));
          for (const gem of state.gauntletGems) {
            gem.material.emissiveIntensity = 2.0 + u * 12.0;
          }
          if (state.snapAnim >= 0.85) {
            state.snapping = false;
            state.gauntlet.rotation.z = 0;
            state.gauntlet.scale.setScalar(0.62);
            setPhase('SNAP_WHITE');
          }
        }
      }
    }

    renderer.render(scene, camera);
  };

  const dispose = () => {
    state.disposed = true;
    envTex.dispose();
    pmrem.dispose();
    renderer.dispose();
  };

  resize(window.innerWidth, window.innerHeight);
  return {
    update,
    resize,
    setPhase,
    getPhase: () => state.phase,
    rotateView,
    advanceBridge,
    pickAt,
    triggerSnap,
    highlightStone,
    exitPortalDive,
    dispose,
  };
}
