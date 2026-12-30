/**
 * @file bifrost-world.js
 * @brief Monde 3D Three.js complet :
 *        1) Chalet & Stormbreaker 2K HDR plante + Faisceau Bifrost vertical,
 *        2) Pont Arc-en-Ciel horizontal + Lignes de lumiere paralleles + Cylindre 360 d'Ouvertures 2026 cliquables,
 *        3) Sceau d'atterrissage + Aurore Boreale + Gant de l'Infini 2K HDR + Snap -> Faille Blanche & Cartes Amis.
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
  createCurvedPortalRing,
  createCenterObserver,
  enhanceMarvelPropInThree,
} from './bifrost-shaders.js';

/**
 * @brief Cree un rideau d'Aurore Boreale ondulante GLSL au-dessus de la clairiere d'atterrissage.
 * @return {{mesh: THREE.Mesh, update: (t: number) => void}} Aurore 3D.
 */
function createAuroraCurtain() {
  const geo = new THREE.CylinderGeometry(24, 28, 13, 64, 1, true, Math.PI * 0.62, Math.PI * 0.76);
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
        p.x += sin(uv.x * 14.0 + uTime * 0.7) * 1.1;
        p.z += cos(uv.x * 11.0 - uTime * 0.5) * 0.9;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float bands = 0.5 + 0.5 * sin(vUv.x * 36.0 + sin(vUv.y * 5.0 + uTime * 0.9) * 3.0);
        float curtain = pow(bands, 2.4) * smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
        vec3 emerald = vec3(0.08, 0.95, 0.58);
        vec3 violet = vec3(0.58, 0.22, 1.00);
        vec3 col = mix(emerald, violet, smoothstep(0.2, 0.85, vUv.y));
        gl_FragColor = vec4(col * curtain * 0.85, curtain * 0.72);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 11.5, -2);
  return { mesh, update: (t) => { uni.uTime.value = t; } };
}

/**
 * @brief Cree le Sceau geometrique Asgardien du Bifrost grave/brule dans la neige a l'atterrissage.
 * @return {THREE.Mesh} Sceau 3D.
 */
function createBifrostGroundSeal() {
  const cvs = document.createElement('canvas');
  cvs.width = 512;
  cvs.height = 512;
  const ctx = cvs.getContext('2d');
  const cx = 256, cy = 256;

  // Disque de neige brulee sombre sous les runes pour un contraste fort sur le sol blanc !
  const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, 246);
  bg.addColorStop(0, 'rgba(12, 18, 34, 0.72)');
  bg.addColorStop(0.75, 'rgba(16, 12, 8, 0.62)');
  bg.addColorStop(1, 'rgba(12, 18, 34, 0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 246, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#18C8F0';
  for (const r of [232, 214, 152, 86]) {
    ctx.lineWidth = r === 214 ? 5 : 2.8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Etoile octogonale runique Asgardienne or incandescent
  ctx.strokeStyle = '#FFB838';
  ctx.lineWidth = 3.5;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 42, cy + Math.sin(a) * 42);
    ctx.lineTo(cx + Math.cos(a) * 230, cy + Math.sin(a) * 230);
    ctx.stroke();
    const a2 = ((i + 3) / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 214, cy + Math.sin(a) * 214);
    ctx.lineTo(cx + Math.cos(a2) * 214, cy + Math.sin(a2) * 214);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 6.8), mat);
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.position.set(0, 0.08, 3.8);
  return mesh;
}

/**
 * @brief Initialise le monde WebGL Three.js multi-actes (Stormbreaker -> Bifrost Cylindrique -> Gant Snap -> Cartes).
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
  renderer.toneMappingExposure = 1.16;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // Environnement HDR procedural indispensable pour sublimer le bronze du Gant et l'acier Uru !
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#040711');
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(48, 1, 0.15, 220);
  const isMobileInit = window.innerWidth < PERF_LIMITS.mobileBreakpoint;

  // Groupes de chapitres distincts pour zero surcharge GPU
  const worldClearing = new THREE.Group();
  const worldBifrost = new THREE.Group();
  worldBifrost.visible = false;
  scene.add(worldClearing, worldBifrost);

  // Eclairage riche
  const hemi = new THREE.HemisphereLight('#9CC4FF', '#121E36', 0.85);
  const keyLight = new THREE.DirectionalLight('#FFF5E4', 2.1);
  keyLight.position.set(6, 12, 10);
  const rimCyan = new THREE.PointLight('#26E6FF', 28, 28, 1.4);
  rimCyan.position.set(3.5, 4.0, 6.5);
  scene.add(hemi, keyLight, rimCyan);

  // Etoiles profondes communes
  const starCount = isMobileInit ? 500 : 1100;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const r = 45 + Math.random() * 50;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = Math.abs(r * Math.cos(ph)) * 0.8 + 1;
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#E8F2FF', size: 0.28, transparent: true, opacity: 0.88 }));
  scene.add(stars);

  // --- MONDE 1 & 3 : CLAIRIERE, CHALET, SCEAU, AURORE, STORMBREAKER & GANT ---
  const aurora = createAuroraCurtain();
  aurora.mesh.visible = false;
  const groundSeal = createBifrostGroundSeal();
  groundSeal.visible = false;
  worldClearing.add(aurora.mesh, groundSeal);

  // Colonne verticale prismatique du Bifrost (coeur blanc-or + gaine emeraude-cyan) qui frappe Stormbreaker !
  const verticalBeam = new THREE.Group();
  const pillarMat = new THREE.MeshBasicMaterial({
    color: '#28F5C8',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    color: '#FFF6DC',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  verticalBeam.add(
    new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.65, 36, 32, 1, true), pillarMat),
    new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 36, 24, 1, true), coreMat),
  );
  verticalBeam.position.set(1.55, 18, 5.2);
  verticalBeam.visible = false;
  worldClearing.add(verticalBeam);

  // Faille blanche 3D ouverte dans l'espace-temps apres le Snap !
  const snapRift = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.35, 1),
    new THREE.MeshBasicMaterial({ color: '#FFFDF6', transparent: true, opacity: 0.92 }),
  );
  snapRift.scale.set(2.4, 0.55, 0.25);
  snapRift.position.set(0, 3.65, 3.2);
  snapRift.visible = false;
  worldClearing.add(snapRift);

  // Anneau d'invitation au pied de Stormbreaker
  const axeBeacon = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 36),
    new THREE.MeshBasicMaterial({ color: '#26E6FF', transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  );
  axeBeacon.rotation.x = -Math.PI * 0.5;
  axeBeacon.position.set(1.55, 0.10, 5.2);
  worldClearing.add(axeBeacon);

  // --- MONDE 2 : PONT ARC-EN-CIEL + LIGNES DE LUMIERE + CYLINDRE 360 D'OUVERTURES 2026 ---
  const rainbowBridge = createRainbowBridgeMesh(THREE);
  const lightStreams = createBifrostLightStreams(THREE, isMobileInit);
  const portalRing = createCurvedPortalRing(THREE, EVENTS_2026);
  const observer = createCenterObserver(THREE);
  worldBifrost.add(rainbowBridge.mesh, lightStreams.group, portalRing.group, observer);

  const state = {
    disposed: false,
    phase: 'CHALET_AXE', // 'CHALET_AXE' | 'SUMMON_WALK' | 'BIFROST_GALLERY' | 'PORTAL_DIVE' | 'AURORA_GAUNTLET' | 'SNAP_WHITE'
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
    activeStoneId: null,
    snapAnim: 0,
    snapping: false,
    showcaseAngle: Math.PI + 0.26,
    width: window.innerWidth,
    height: window.innerHeight,
  };

  const loader = new GLTFLoader();
  let loadedCount = 0;
  const checkAllLoaded = () => {
    loadedCount += 1;
    if (loadedCount === 1) callbacks.onReady?.();
  };

  // Chargement de la clairiere Blender (sapins + pavillon illumine + foule)
  loader.load('/assets/scene-nouvel-an.glb', (gltf) => {
    if (state.disposed) return;
    gltf.scene.traverse((o) => {
      if (o.name.startsWith('Num_')) o.visible = false;
    });
    worldClearing.add(gltf.scene);
    checkAllLoaded();
  }, undefined, (e) => callbacks.onError?.(e));

  // Chargement de Stormbreaker 2K HDR
  loader.load('/assets/stormbreaker.glb', (gltf) => {
    if (state.disposed) return;
    const sb = gltf.scene;
    enhanceMarvelPropInThree(THREE, sb, 'stormbreaker', maxAniso);
    sb.scale.setScalar(0.72);
    // Plante dans la neige au coin droit devant le chalet !
    sb.position.set(1.55, 1.18, 5.2);
    sb.rotation.set(0.14, -0.45, 0.24);
    state.stormbreaker = sb;
    worldClearing.add(sb);
    checkAllLoaded();
  });

  // Chargement du Gant de l'Infini 2K HDR + 6 joyaux 3D en relief
  loader.load('/assets/infinity-gauntlet.glb', (gltf) => {
    if (state.disposed) return;
    const gt = gltf.scene;
    state.gauntletGems = enhanceMarvelPropInThree(THREE, gt, 'gauntlet', maxAniso);
    gt.scale.setScalar(0.64);
    gt.position.set(0, 2.08, 6.0);
    gt.visible = false;
    state.gauntlet = gt;
    worldClearing.add(gt);
    checkAllLoaded();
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
    groundSeal.visible = postLanding;
    snapRift.visible = nextPhase === 'SNAP_WHITE';
    axeBeacon.visible = nextPhase === 'CHALET_AXE';
    verticalBeam.visible = nextPhase === 'SUMMON_WALK';

    if (state.stormbreaker) {
      if (postLanding) {
        // Stormbreaker s'est deplace avec toi et est replante pres du sceau du Bifrost !
        state.stormbreaker.position.set(-1.65, 1.16, 4.6);
        state.stormbreaker.rotation.set(0.10, 0.52, -0.20);
      } else {
        state.stormbreaker.position.set(1.55, 1.18, 5.2);
        state.stormbreaker.rotation.set(0.14, -0.45, 0.24);
      }
    }
    if (state.gauntlet) {
      state.gauntlet.visible = postLanding;
    }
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

    // 1. Acte 1 : Stormbreaker plante dans la neige pres du chalet
    if (state.phase === 'CHALET_AXE') {
      camera.position.set(Math.sin(clockSec * 0.35) * 0.25, 2.05, 11.2);
      camera.lookAt(0.85, 1.45, 3.5);
      axeBeacon.scale.setScalar(1 + 0.14 * Math.sin(clockSec * 3.6));
      if (state.stormbreaker) {
        rimCyan.position.set(1.55, 2.1, 5.4);
        rimCyan.intensity = 22 + 8 * Math.sin(clockSec * 4.2);
      }
    }

    // 2. Marche automatique vers Stormbreaker + Faisceau Vertical du Bifrost !
    if (state.phase === 'SUMMON_WALK') {
      const walkU = clamp(state.phaseTime / 1.45, 0, 1);
      const beamU = clamp((state.phaseTime - 0.45) / 1.85, 0, 1);
      const stepBob = walkU < 1 ? Math.sin(state.phaseTime * 11.0) * 0.065 : 0;

      camera.position.set(
        THREE.MathUtils.lerp(0, 1.35, walkU),
        THREE.MathUtils.lerp(2.05, 1.75, walkU) + stepBob,
        THREE.MathUtils.lerp(11.2, 6.85, walkU),
      );
      camera.lookAt(1.55, 1.55 + beamU * 2.6, 5.2);

      pillarMat.opacity = Math.sin(beamU * Math.PI * 0.5) * 0.86;
      coreMat.opacity = Math.sin(beamU * Math.PI * 0.5) * 0.94;
      verticalBeam.rotation.y += dt * 4.5;
      rimCyan.intensity = 25 + beamU * 110;

      if (state.stormbreaker && walkU > 0.72) {
        // Tu saisis Stormbreaker qui s'eleve dans le faisceau !
        const lift = clamp((state.phaseTime - 1.2) / 1.4, 0, 1);
        state.stormbreaker.position.y = 1.18 + lift * 1.1;
        state.stormbreaker.rotation.z = 0.24 - lift * 0.24;
      }
      if (state.phaseTime >= 2.75) {
        setPhase('BIFROST_GALLERY');
      }
    }

    // 3. Acte 2 : Pont Arc-en-Ciel horizontal + Lignes de lumiere + Cylindre 360 d'Ouvertures 2026
    if (state.phase === 'BIFROST_GALLERY' || state.phase === 'PORTAL_DIVE') {
      state.yaw += (state.targetYaw - state.yaw) * Math.min(1, dt * 6.5);
      state.pitch += (state.targetPitch - state.pitch) * Math.min(1, dt * 6.5);
      state.yawVelocity *= Math.pow(0.06, dt);

      const speedBoost = state.phase === 'PORTAL_DIVE' ? 2.6 : 1.0;
      rainbowBridge.update(clockSec, speedBoost);
      lightStreams.update(dt, clockSec, speedBoost);
      portalRing.update(clockSec, state.yawVelocity, state.hoveredPortalId);

      // L'anneau cylindrique tourne autour de l'observateur central
      portalRing.group.rotation.y = state.yaw;
      const head = observer.getObjectByName('Observer_Head');
      if (head) {
        head.rotation.y = clamp(-state.yawVelocity * 0.65, -0.45, 0.45);
        head.rotation.x = state.pitch * 0.5;
      }

      if (state.phase === 'PORTAL_DIVE' && state.divingPortal) {
        const wp = new THREE.Vector3();
        state.divingPortal.getWorldPosition(wp);
        const u = clamp(state.phaseTime / 0.85, 0, 1);
        const ease = u * u * (3 - 2 * u);
        camera.position.lerpVectors(new THREE.Vector3(0, 0.55, 5.4), wp.clone().multiplyScalar(0.52), ease);
        camera.lookAt(wp);
      } else {
        camera.position.set(0, 0.55 + state.pitch * 0.9, 5.4 - state.forwardOffset * 0.45);
        camera.lookAt(0, 0.45 + state.pitch * 2.2, -12);
      }
    }

    // 4. Acte 3 & 4 : Aurore Boreale, Sceau Bifrost, Gant de l'Infini 2K HDR & LE SNAP
    if (state.phase === 'AURORA_GAUNTLET' || state.phase === 'SNAP_WHITE') {
      aurora.update(clockSec);
      groundSeal.rotation.z = clockSec * 0.12;
      if (snapRift.visible) {
        snapRift.rotation.z = Math.sin(clockSec * 1.4) * 0.06;
        snapRift.scale.set(2.5 + 0.25 * Math.sin(clockSec * 3.0), 0.52 + 0.08 * Math.cos(clockSec * 2.5), 0.25);
      }

      camera.position.set(Math.sin(clockSec * 0.25) * 0.22, 2.05, 9.2);
      camera.lookAt(0, 1.95, 4.8);

      if (state.gauntlet) {
        // En Acte 4 (Cartes Amis), le Gant se decale elegamment sur le cote pour degager les cartes tout en illuminant la Pierre active !
        const targetGx = state.phase === 'SNAP_WHITE' ? (state.width < 680 ? 0 : -2.35) : 0.18;
        const targetGz = state.phase === 'SNAP_WHITE' ? 4.8 : 6.0;
        state.gauntlet.position.x += (targetGx - state.gauntlet.position.x) * Math.min(1, dt * 5.0);
        state.gauntlet.position.z += (targetGz - state.gauntlet.position.z) * Math.min(1, dt * 5.0);
        state.gauntlet.position.y = 2.06 + Math.sin(clockSec * 1.9) * 0.07;
        state.gauntlet.rotation.y = state.showcaseAngle + Math.sin(clockSec * 0.65) * 0.22;

        // Pulsation des 6 cabochons 3D (et rayon intense sur la pierre active qui agrandit une carte ami !)
        for (const gem of state.gauntletGems) {
          const isAct = state.activeStoneId === gem.userData.stoneId;
          gem.material.emissiveIntensity = isAct ? 6.5 : 1.35 + 0.45 * Math.sin(clockSec * 4.0);
          const sc = isAct ? 1.42 : 1.0;
          const bs = gem.userData.baseScale || [0.06, 0.075, 0.042];
          gem.scale.set(bs[0] * sc, bs[1] * sc, bs[2] * sc);
        }

        if (state.snapping) {
          state.snapAnim += dt;
          // Torsion rapide et puissante du Gant imitant l'impulsion du Snap + onde des 6 Pierres
          const u = clamp(state.snapAnim / 0.85, 0, 1);
          state.gauntlet.rotation.z = Math.sin(u * Math.PI * 2.0) * 0.38;
          state.gauntlet.scale.setScalar(0.64 * (1 + Math.sin(u * Math.PI) * 0.18));
          for (const gem of state.gauntletGems) {
            gem.material.emissiveIntensity = 2.0 + u * 12.0;
          }
          if (state.snapAnim >= 0.85) {
            state.snapping = false;
            state.gauntlet.rotation.z = 0;
            state.gauntlet.scale.setScalar(0.64);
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
