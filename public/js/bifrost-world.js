/**
 * @file bifrost-world.js
 * @brief Monde 3D Three.js a la 1re personne (First-Person POV + Regard 360 libre) :
 *        1) Vue subjective dans la clairiere PBR nocturne (Hangar en charpente bois, epiceas boreaux, zero mannequin plastique) + main riggee 18 os,
 *        2) Traversee du Pont Arc-en-Ciel en 1re personne : on voit sa main + Stormbreaker et le Bifrost devant soi en tournant la tete a 360 degres,
 *        3) Stormbreaker se plante dans la neige et fait jaillir une eruption 3D Or/Bleue du sol ; le Gant repose sous le Hangar,
 *        4) Equipement du Gant sur la main 1re personne (rendu HDR bronze cisele + 6 joyaux GLSL + eclairs 3D) -> SNAP & Cartes 2027.
 */

import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { PERF_LIMITS } from './config.js';
import { clamp } from './timeline.js';
import { EVENTS_2026 } from './events-2026.js';
import {
  buildCinematicNightEnv,
  createRainbowBridgeMesh,
  createBifrostLightStreams,
  createVerticalBifrostColumn,
  createGoldenBlueBifrostEruption,
  createCurvedPortalRing,
  enhanceMarvelPropInThree,
} from './bifrost-shaders.js';

/**
 * @brief Cree un double rideau d'Aurore Boreale ondulante GLSL (emeraude + violet astral) au-dessus du Hangar et de la foret.
 * @return {{mesh: THREE.Mesh, update: (t: number) => void}} Aurore 3D.
 */
function createAuroraCurtain() {
  const geo = new THREE.CylinderGeometry(25, 30, 14, 72, 1, true, Math.PI * 0.56, Math.PI * 0.88);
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
  mesh.position.set(0, 11.4, -4);
  return { mesh, update: (t) => { uni.uTime.value = t; } };
}

/**
 * @brief Cree les volutes de vapeur et braises circulaires la ou le Bifrost rentre dans le sol enneige (0, -0.4).
 * @param {boolean} isMobile Adapte la densite sur mobile.
 * @return {{group: THREE.Group, update: (dt: number, cx: number, cz: number, active: boolean) => void}} Vapeur & braises.
 */
function createImpactSteamAndEmbers(isMobile) {
  const group = new THREE.Group();
  const count = isMobile ? 64 : 130;
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count);
  const rads = new Float32Array(count);
  const angs = new Float32Array(count);

  for (let i = 0; i < count; i += 1) {
    angs[i] = Math.random() * Math.PI * 2;
    rads[i] = 0.4 + Math.random() * 3.1;
    pos[i * 3] = Math.cos(angs[i]) * rads[i];
    pos[i * 3 + 1] = 0.12 + Math.random() * 2.5;
    pos[i * 3 + 2] = Math.sin(angs[i]) * rads[i];
    vel[i] = 0.45 + Math.random() * 0.85;
  }

  const spr = document.createElement('canvas');
  spr.width = 64;
  spr.height = 64;
  const sctx = spr.getContext('2d');
  const rg = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  rg.addColorStop(0, 'rgba(255, 245, 215, 0.95)');
  rg.addColorStop(0.4, 'rgba(130, 225, 255, 0.45)');
  rg.addColorStop(1, 'rgba(120, 200, 255, 0)');
  sctx.fillStyle = rg;
  sctx.fillRect(0, 0, 64, 64);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(spr),
    color: '#FFE6B8',
    size: 0.28,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  group.add(pts);
  group.visible = false;

  return {
    group,
    update(dt, cx, cz, active) {
      group.visible = active;
      if (!active) return;
      group.position.set(cx, 0, cz);
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i += 1) {
        arr[i * 3 + 1] += vel[i] * dt;
        if (arr[i * 3 + 1] > 2.9) {
          arr[i * 3 + 1] = 0.08;
        }
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/**
 * @brief Cree les arcs de foudre cosmique 3D qui crepitent entre les 6 Pierres d'Infini sur le Gant lors du Snap !
 * @return {{lines: THREE.LineSegments, update: (t: number, power: number) => void}} Eclairs du Gant.
 */
function createGauntletLightningArcs() {
  const segCount = 36;
  const pos = new Float32Array(segCount * 2 * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({
    color: '#9CF6FF',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
  });
  const lines = new THREE.LineSegments(geo, mat);
  const anchors = [
    [-0.61, 0.48, -0.21],
    [-0.34, 0.53, -0.29],
    [-0.02, 0.55, -0.27],
    [0.26, 0.53, -0.21],
    [-0.17, 0.12, -0.40],
    [0.66, 0.01, -0.18],
  ];

  return {
    lines,
    update(t, power) {
      mat.opacity = clamp(power, 0, 0.95);
      lines.visible = power > 0.02;
      if (!lines.visible) return;
      const arr = geo.attributes.position.array;
      for (let s = 0; s < segCount; s += 1) {
        const a0 = anchors[s % anchors.length];
        const a1 = anchors[(s + 1 + (s % 3)) % anchors.length];
        const u0 = (s % 6) / 6.0;
        const u1 = u0 + 0.16;
        const j0 = Math.sin(t * 42.0 + s * 3.7) * 0.035 * power;
        const j1 = Math.cos(t * 39.0 + s * 5.1) * 0.035 * power;
        const idx = s * 6;
        arr[idx] = a0[0] + (a1[0] - a0[0]) * u0 + j0;
        arr[idx + 1] = a0[1] + (a1[1] - a0[1]) * u0 + j1;
        arr[idx + 2] = a0[2] + (a1[2] - a0[2]) * u0 - 0.03;
        arr[idx + 3] = a0[0] + (a1[0] - a0[0]) * u1 - j1;
        arr[idx + 4] = a0[1] + (a1[1] - a0[1]) * u1 + j0;
        arr[idx + 5] = a0[2] + (a1[2] - a0[2]) * u1 - 0.03;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/**
 * @brief Initialise le monde WebGL Three.js 1re personne (Stormbreaker -> Pont Bifrost Subjectif -> Impact & Hangar -> Snap).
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
  renderer.toneMappingExposure = 1.08;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  // Environnement HDR nocturne sur-mesure : bronze riche et acier Uru sans aucune tache blanche surexposee !
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = buildCinematicNightEnv(THREE, pmrem);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#030712');
  scene.environment = envTex;
  scene.fog = new THREE.FogExp2('#040918', 0.014);

  const camera = new THREE.PerspectiveCamera(54, 1, 0.08, 220);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  // Rig 1re personne attache directement a la camera (main humaine + Stormbreaker + Gant equipe !)
  const fpRig = new THREE.Group();
  camera.add(fpRig);
  const fpWarmLight = new THREE.PointLight('#FFE2B0', 1.65, 3.2, 1.4);
  fpWarmLight.position.set(0.18, 0.25, -0.25);
  const fpRimLight = new THREE.PointLight('#38E8FF', 1.25, 3.0, 1.5);
  fpRimLight.position.set(-0.35, 0.12, -0.45);
  fpRig.add(fpWarmLight, fpRimLight);

  const isMobileInit = window.innerWidth < PERF_LIMITS.mobileBreakpoint;

  const worldClearing = new THREE.Group();
  const worldBifrost = new THREE.Group();
  worldBifrost.visible = false;
  scene.add(worldClearing, worldBifrost);

  // Eclairage nocturne photorealiste : clair de lune, chaleur ambre sous la charpente du Hangar, et impact Bifrost
  const hemi = new THREE.HemisphereLight('#5E8CE0', '#091122', 0.52);
  const moonLight = new THREE.DirectionalLight('#BDD4FF', 0.92);
  moonLight.position.set(6, 13, 8);
  const hangarWarmLight = new THREE.PointLight('#FFA43E', 38, 16, 1.35);
  hangarWarmLight.position.set(0, 2.85, -5.85);
  const altarSpotGlow = new THREE.PointLight('#FFBE55', 9.5, 6.5, 1.6);
  altarSpotGlow.position.set(0, 2.35, -5.55);
  const bifrostImpactLight = new THREE.PointLight('#FFD252', 26, 22, 1.35);
  bifrostImpactLight.position.set(1.35, 2.2, 2.4);
  scene.add(hemi, moonLight, hangarWarmLight, altarSpotGlow, bifrostImpactLight);

  // Ciel etoile profond
  const starCount = isMobileInit ? 550 : 1200;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const r = 46 + Math.random() * 54;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = Math.abs(r * Math.cos(ph)) * 0.84 + 1;
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#E8F2FF', size: 0.28, transparent: true, opacity: 0.9 })));

  // --- MONDE 1 & 3 : CLAIRIERE PBR NOCTURNE (ZERO POUPÉES PLASTIQUE), HANGAR BOIS, ERUPTION 3D OR/BLEUE DU BIFROST ---
  const aurora = createAuroraCurtain();
  aurora.mesh.visible = false;
  const groundEruption = createGoldenBlueBifrostEruption(THREE);
  groundEruption.group.visible = false;
  const impactSteam = createImpactSteamAndEmbers(isMobileInit);
  const verticalBifrost = createVerticalBifrostColumn(THREE);
  verticalBifrost.group.visible = false;
  worldClearing.add(aurora.mesh, groundEruption.group, impactSteam.group, verticalBifrost.group);

  // Anneau d'appel au pied de Stormbreaker en Acte 1
  const axeBeacon = new THREE.Mesh(
    new THREE.RingGeometry(0.48, 0.68, 40),
    new THREE.MeshBasicMaterial({ color: '#26E6FF', transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  );
  axeBeacon.rotation.x = -Math.PI * 0.5;
  axeBeacon.position.set(1.35, 0.08, 2.4);
  worldClearing.add(axeBeacon);

  // Halo doré autour du Gant de l'Infini sous le Hangar
  const altarHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.56, 36),
    new THREE.MeshBasicMaterial({ color: '#FFCA58', transparent: true, opacity: 0.82, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
  );
  altarHalo.rotation.x = -Math.PI * 0.5;
  altarHalo.position.set(0, 1.48, -5.85);
  altarHalo.visible = false;
  worldClearing.add(altarHalo);

  // Faille blanche 3D ouverte dans le ciel apres le Snap !
  const snapRift = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.45, 1),
    new THREE.MeshBasicMaterial({ color: '#FFFDF6', transparent: true, opacity: 0.94 }),
  );
  snapRift.scale.set(2.7, 0.56, 0.25);
  snapRift.position.set(0, 4.35, -1.5);
  snapRift.visible = false;
  worldClearing.add(snapRift);

  // --- MONDE 2 : PONT ARC-EN-CIEL 1RE PERSONNE + FLUX RAGNAROK + CYLINDRE 360 D'OUVERTURES 2026 ---
  const rainbowBridge = createRainbowBridgeMesh(THREE);
  const lightStreams = createBifrostLightStreams(THREE, isMobileInit);
  const portalRing = createCurvedPortalRing(THREE, EVENTS_2026);
  worldBifrost.add(rainbowBridge.mesh, lightStreams.group, portalRing.group);

  const gauntletArcs = createGauntletLightningArcs();

  const state = {
    disposed: false,
    // Phases : 'CHALET_AXE' | 'SUMMON_WALK' | 'BIFROST_GALLERY' | 'PORTAL_DIVE' | 'AURORA_GAUNTLET' | 'GAUNTLET_FPS' | 'SNAP_WHITE'
    phase: 'CHALET_AXE',
    phaseTime: 0,
    headYaw: 0,
    targetYaw: 0,
    yawVelocity: 0,
    headPitch: -0.04,
    targetPitch: -0.04,
    swayX: 0,
    swayY: 0,
    forwardOffset: 0,
    hoveredPortalId: null,
    divingPortal: null,
    stormbreaker: null,
    fpStormbreaker: null,
    fpHumanHand: null,
    handBones: {},
    handRestRot: {},
    palmGripBone: null,
    handGripAmount: 0.15,
    hangarGauntlet: null,
    hangarGems: [],
    fpGauntlet: null,
    fpGauntletBones: {},
    fpGauntletRestRot: {},
    fpGems: [],
    activeStoneId: null,
    snapAnim: 0,
    snapping: false,
    equipTransition: 0,
    cameraShake: 0,
    width: window.innerWidth,
    height: window.innerHeight,
  };

  /**
   * @brief Indexe les os et rotations de repos d'un squelette glTF dans des dictionnaires rapides.
   * @param {THREE.Object3D} root Racine du modele GLB charge.
   * @param {Record<string, THREE.Bone>} boneMap Dictionnaire os -> Bone.
   * @param {Record<string, {x:number,y:number,z:number}>} restMap Rotations de repos.
   */
  const indexRigBones = (root, boneMap, restMap) => {
    root.traverse((obj) => {
      if (obj.isBone || obj.type === 'Bone') {
        boneMap[obj.name] = obj;
        restMap[obj.name] = { x: obj.rotation.x, y: obj.rotation.y, z: obj.rotation.z };
      }
    });
  };

  /**
   * @brief Anime l'articulation naturelle des 5 doigts humains (respiration ouverte -> fermeture fermee autour de Stormbreaker).
   * @param {number} grip Niveau de fermeture [0..1].
   * @param {number} t Temps courant en secondes.
   */
  const applyHandFingerGrip = (grip, t) => {
    const bones = state.handBones;
    const rest = state.handRestRot;
    if (!bones.Palm_Grip) return;
    const breathe = Math.sin(t * 2.1) * 0.045;
    const fingerSpec = [
      ['Index', 0.92, 0.96, 0.72, 0.0],
      ['Middle', 0.98, 1.02, 0.78, 0.25],
      ['Ring', 1.02, 1.04, 0.82, 0.5],
      ['Pinky', 0.95, 0.98, 0.76, 0.75],
    ];
    for (const [name, c1, c2, c3, ph] of fingerSpec) {
      const wave = breathe * Math.sin(t * 1.4 + ph);
      const b1 = bones[`${name}_01`];
      const b2 = bones[`${name}_02`];
      const b3 = bones[`${name}_03`];
      if (b1) b1.rotation.x = rest[`${name}_01`].x + grip * c1 + wave;
      if (b2) b2.rotation.x = rest[`${name}_02`].x + grip * c2 + wave * 0.8;
      if (b3) b3.rotation.x = rest[`${name}_03`].x + grip * c3 + wave * 0.6;
    }
    if (bones.Thumb_01) {
      bones.Thumb_01.rotation.x = rest.Thumb_01.x + grip * 0.62 + breathe * 0.5;
      bones.Thumb_01.rotation.z = rest.Thumb_01.z - grip * 0.44;
    }
    if (bones.Thumb_02) bones.Thumb_02.rotation.x = rest.Thumb_02.x + grip * 0.55;
    if (bones.Thumb_03) bones.Thumb_03.rotation.x = rest.Thumb_03.x + grip * 0.42;
  };

  /**
   * @brief Anime un VRAI claquement de doigts articule sur le Gant de l'Infini rigge 12 os.
   * @param {number} u Progression du Snap [0..1], ou -1 au repos vivant.
   * @param {number} t Temps courant en secondes.
   */
  const applyGauntletSnapPose = (u, t) => {
    const bones = state.fpGauntletBones;
    const rest = state.fpGauntletRestRot;
    if (!bones.G_Palm) return;
    const idle = Math.sin(t * 1.7) * 0.04;
    const setBone = (name, dx, dy = 0, dz = 0) => {
      const b = bones[name];
      const r = rest[name];
      if (b && r) b.rotation.set(r.x + dx, r.y + dy, r.z + dz);
    };
    if (u < 0) {
      // Pose naturelle vivante avec legere flexion organique des phalanges
      setBone('G_Pinky_01', 0.24 + idle);
      setBone('G_Pinky_02', 0.22 + idle * 0.8);
      setBone('G_Ring_01', 0.16 + idle * 0.9);
      setBone('G_Ring_02', 0.15 + idle * 0.7);
      setBone('G_Middle_01', 0.08 - idle * 0.5);
      setBone('G_Middle_02', 0.08);
      setBone('G_Index_01', 0.05 + idle * 0.4);
      setBone('G_Index_02', 0.06);
      setBone('G_Thumb_01', 0.08, 0, -0.05);
      setBone('G_Thumb_02', 0.06);
      return;
    }
    const build = clamp(u / 0.62, 0, 1);
    const snap = clamp((u - 0.62) / 0.18, 0, 1);
    const release = clamp((u - 0.80) / 0.20, 0, 1);
    // Auriculaire & annulaire replies vers la paume, pouce + majeur en tension puis claquement sec !
    setBone('G_Pinky_01', build * 1.15);
    setBone('G_Pinky_02', build * 1.05);
    setBone('G_Ring_01', build * 1.05);
    setBone('G_Ring_02', build * 0.98);
    setBone('G_Index_01', build * 0.12 - snap * 0.22);
    setBone('G_Index_02', build * 0.14);
    const midFlex = build * 0.72 + snap * 0.78 - release * 0.25;
    setBone('G_Middle_01', midFlex);
    setBone('G_Middle_02', build * 0.68 + snap * 0.55);
    const thFlex = build * 0.56 - snap * 0.48;
    setBone('G_Thumb_01', thFlex, 0, -build * 0.36 + snap * 0.28);
    setBone('G_Thumb_02', build * 0.44 - snap * 0.38);
  };

  /**
   * @brief Rattache physiquement Stormbreaker dans la paume (`Palm_Grip`) quand les deux modeles sont charges.
   */
  const attachStormbreakerToPalm = () => {
    if (!state.fpStormbreaker) return;
    if (state.palmGripBone && state.fpStormbreaker.parent !== state.palmGripBone) {
      state.palmGripBone.add(state.fpStormbreaker);
      state.fpStormbreaker.scale.setScalar(0.18);
      state.fpStormbreaker.position.set(0.02, 0.04, 0.02);
      state.fpStormbreaker.rotation.set(0.28, 0.55, -0.32);
    }
  };

  const loader = new GLTFLoader();
  let readyFired = false;
  const markReady = () => {
    if (!readyFired) {
      readyFired = true;
      callbacks.onReady?.();
    }
  };

  // 1. Clairiere PBR nocturne + Hangar en charpente bois + 18 epiceas boreaux (zero mannequin plastique)
  const pathStones = [];
  loader.load('/assets/scene-nouvel-an.glb', (gltf) => {
    if (state.disposed) return;
    gltf.scene.traverse((o) => {
      if (o.name.startsWith('Num_')) o.visible = false;
      if (o.name.includes('Path_Stone')) pathStones.push(o);
      if (o.isMesh && o.material) {
        o.material.envMapIntensity = 0.22;
        for (const k of ['map', 'normalMap', 'roughnessMap']) {
          if (o.material[k]) {
            o.material[k].anisotropy = maxAniso;
            o.material[k].needsUpdate = true;
          }
        }
      }
    });
    worldClearing.add(gltf.scene);
    markReady();
  }, undefined, (e) => callbacks.onError?.(e));

  // 2. Main droite humaine PBR RIGGEE 18 os (fp-hands-rigged.glb) : doigts naturels qui serrent Stormbreaker !
  loader.load('/assets/fp-hands-rigged.glb', (gltf) => {
    if (state.disposed) return;
    const hand = gltf.scene;
    hand.traverse((o) => {
      if (o.isMesh && o.material) {
        o.material.envMapIntensity = 0.34;
        if (o.material.map) o.material.map.anisotropy = maxAniso;
        if (o.material.normalMap) o.material.normalMap.anisotropy = maxAniso;
      }
    });
    indexRigBones(hand, state.handBones, state.handRestRot);
    state.palmGripBone = state.handBones.Palm_Grip || null;
    hand.scale.setScalar(1.22);
    hand.position.set(0.26, -0.22, -0.47);
    hand.rotation.set(0.22, Math.PI + 0.24, -0.14);
    state.fpHumanHand = hand;
    fpRig.add(hand);
    attachStormbreakerToPalm();
  });

  // 3. Stormbreaker 2K HDR (plante dans la neige + physiquement saisi dans la paume Palm_Grip !)
  loader.load('/assets/stormbreaker.glb', (gltf) => {
    if (state.disposed) return;
    const sb = gltf.scene;
    enhanceMarvelPropInThree(THREE, sb, 'stormbreaker', maxAniso);
    sb.scale.setScalar(0.68);
    sb.position.set(1.35, 1.10, 2.4);
    sb.rotation.set(0.14, -0.45, 0.22);
    state.stormbreaker = sb;
    worldClearing.add(sb);

    const fpSb = sb.clone(true);
    fpSb.visible = false;
    state.fpStormbreaker = fpSb;
    fpRig.add(fpSb);
    attachStormbreakerToPalm();
  });

  // 4A. Gant de l'Infini 2K HDR sur le socle SOUS le Hangar
  loader.load('/assets/infinity-gauntlet.glb', (gltf) => {
    if (state.disposed) return;
    const hangarGt = gltf.scene;
    state.hangarGems = enhanceMarvelPropInThree(THREE, hangarGt, 'gauntlet', maxAniso);
    hangarGt.scale.setScalar(0.44);
    hangarGt.position.set(0, 2.08, -5.85);
    hangarGt.rotation.set(0, Math.PI, 0);
    hangarGt.visible = false;
    state.hangarGauntlet = hangarGt;
    worldClearing.add(hangarGt);
  });

  // 4B. Gant de l'Infini 2K HDR RIGGE 12 os equipe sur TA MAIN 1re personne pour un VRAI claquement de doigts !
  loader.load('/assets/infinity-gauntlet-rigged.glb', (gltf) => {
    if (state.disposed) return;
    const fpGt = gltf.scene;
    state.fpGems = enhanceMarvelPropInThree(THREE, fpGt, 'gauntlet', maxAniso);
    indexRigBones(fpGt, state.fpGauntletBones, state.fpGauntletRestRot);
    fpGt.add(gauntletArcs.lines);
    fpGt.scale.setScalar(0.195);
    fpGt.position.set(0.30, -0.19, -0.74);
    fpGt.rotation.set(0.10, Math.PI + 0.28, -0.06);
    fpGt.visible = false;
    state.fpGauntlet = fpGt;
    fpRig.add(fpGt);
  });

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  const syncHandsVisibility = (ph) => {
    const hasGauntletOnHand = ph === 'GAUNTLET_FPS' || ph === 'SNAP_WHITE';
    if (state.fpHumanHand) {
      state.fpHumanHand.visible = !hasGauntletOnHand && ph !== 'PORTAL_DIVE';
    }
    if (state.fpStormbreaker) {
      state.fpStormbreaker.visible = ph === 'BIFROST_GALLERY';
    }
    if (state.fpGauntlet) {
      state.fpGauntlet.visible = hasGauntletOnHand;
    }
    if (state.hangarGauntlet) {
      state.hangarGauntlet.visible = ph === 'AURORA_GAUNTLET';
    }
    altarHalo.visible = ph === 'AURORA_GAUNTLET';
  };

  const setPhase = (nextPhase) => {
    state.phase = nextPhase;
    state.phaseTime = 0;
    state.divingPortal = null;

    const inBifrost = nextPhase === 'BIFROST_GALLERY' || nextPhase === 'PORTAL_DIVE';
    worldBifrost.visible = inBifrost;
    worldClearing.visible = !inBifrost;
    scene.fog.density = inBifrost ? 0.004 : 0.013;

    const postLanding = nextPhase === 'AURORA_GAUNTLET' || nextPhase === 'GAUNTLET_FPS' || nextPhase === 'SNAP_WHITE';
    aurora.mesh.visible = postLanding;
    groundEruption.group.visible = postLanding || nextPhase === 'SUMMON_WALK';
    snapRift.visible = nextPhase === 'SNAP_WHITE';
    axeBeacon.visible = nextPhase === 'CHALET_AXE';
    verticalBifrost.group.visible = nextPhase === 'SUMMON_WALK' || postLanding;

    for (const stObj of pathStones) {
      if (/[0123]$/.test(stObj.name)) {
        stObj.visible = !postLanding;
      }
    }

    if (nextPhase === 'CHALET_AXE') {
      state.headYaw = state.targetYaw = -0.14;
      state.headPitch = state.targetPitch = -0.04;
      state.cameraShake = 0;
    } else if (nextPhase === 'BIFROST_GALLERY') {
      state.headYaw = state.targetYaw = 0;
      state.headPitch = state.targetPitch = 0.03;
      state.forwardOffset = 0;
    } else if (nextPhase === 'AURORA_GAUNTLET') {
      state.headYaw = state.targetYaw = 0.16;
      state.headPitch = state.targetPitch = -0.05;
      // Impact physique de la pointe de Stormbreaker dans la neige -> secousse camera cinematographique !
      state.cameraShake = 0.14;
    } else if (nextPhase === 'GAUNTLET_FPS') {
      state.equipTransition = 0;
      state.headYaw = state.targetYaw = 0;
      state.headPitch = state.targetPitch = -0.02;
    }

    if (nextPhase === 'SUMMON_WALK') {
      groundEruption.placeAt(1.35, 2.4, 0.56);
      verticalBifrost.group.position.set(1.35, 0, 2.4);
    } else if (postLanding) {
      groundEruption.placeAt(-0.85, -0.25, 1.02);
      verticalBifrost.group.position.set(-0.85, 0, -0.25);
    }

    if (state.stormbreaker) {
      if (postLanding) {
        state.stormbreaker.position.set(-2.05, 1.08, 0.45);
        state.stormbreaker.rotation.set(0.12, 0.48, -0.24);
      } else {
        state.stormbreaker.position.set(1.35, 1.10, 2.4);
        state.stormbreaker.rotation.set(0.14, -0.45, 0.22);
      }
    }

    syncHandsVisibility(nextPhase);
    callbacks.onPhaseChange?.(nextPhase);
  };

  const resize = (w, h) => {
    state.width = Math.max(1, w);
    state.height = Math.max(1, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PERF_LIMITS.maxDpr));
    renderer.setSize(state.width, state.height, false);
    camera.aspect = state.width / state.height;
    camera.fov = state.width < 560 ? 64 : 54;
    camera.updateProjectionMatrix();
  };

  const rotateView = (dx, dy) => {
    // Rotation subjective 1re personne ("tourner la tete" a 360 degres horizontalement + haut/bas !)
    state.targetYaw -= dx * 0.0042;
    state.yawVelocity = clamp(-dx * 0.012, -0.65, 0.65);
    state.targetPitch = clamp(state.targetPitch - dy * 0.0028, -0.42, 0.48);
  };

  const advanceBridge = (delta) => {
    state.forwardOffset = clamp(state.forwardOffset + delta * 0.02, -4.0, 6.0);
  };

  const pickAt = (clientX, clientY, isClick = false) => {
    ndc.x = (clientX / state.width) * 2 - 1;
    ndc.y = -(clientY / state.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    if (state.phase === 'CHALET_AXE' && state.stormbreaker) {
      const hits = raycaster.intersectObject(state.stormbreaker, true);
      if (isClick && hits.length > 0) {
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
        syncHandsVisibility('PORTAL_DIVE');
        callbacks.onOpenEvent?.(hitEv);
        return true;
      }
      return Boolean(hitEv);
    }

    if (state.phase === 'AURORA_GAUNTLET' && state.hangarGauntlet) {
      const hits = raycaster.intersectObject(state.hangarGauntlet, true);
      if (isClick && (hits.length > 0 || (Math.abs(ndc.x) < 0.28 && Math.abs(ndc.y) < 0.35))) {
        setPhase('GAUNTLET_FPS');
        return true;
      }
      return hits.length > 0;
    }

    if (state.phase === 'GAUNTLET_FPS' && state.fpGauntlet && isClick) {
      const hits = raycaster.intersectObject(state.fpGauntlet, true);
      if (hits.length > 0) {
        triggerSnap();
        return true;
      }
    }
    return false;
  };

  const equipGauntlet = () => {
    setPhase('GAUNTLET_FPS');
  };

  const triggerSnap = () => {
    if (state.snapping) return;
    if (state.phase !== 'GAUNTLET_FPS') {
      setPhase('GAUNTLET_FPS');
    }
    state.snapping = true;
    state.snapAnim = 0;
  };

  const highlightStone = (stoneId) => {
    state.activeStoneId = stoneId;
  };

  const exitPortalDive = () => {
    if (state.phase === 'PORTAL_DIVE') {
      state.phase = 'BIFROST_GALLERY';
      state.divingPortal = null;
      syncHandsVisibility('BIFROST_GALLERY');
    }
  };

  const updateJewels = (gems, clockSec, boost = 1.0) => {
    for (const gem of gems) {
      const isAct = state.activeStoneId === gem.userData.stoneId;
      const u = gem.userData.jewelUni;
      if (u) {
        u.uTime.value = clockSec;
        u.uGlow.value = isAct ? 2.6 : (1.05 + 0.25 * Math.sin(clockSec * 3.8)) * boost;
      }
      const sc = isAct ? 1.42 : 1.0;
      const bs = gem.userData.baseScale || [0.056, 0.072, 0.042];
      gem.scale.set(bs[0] * sc, bs[1] * sc, bs[2] * sc);
    }
  };

  const update = (dt, clockSec) => {
    if (state.disposed) return;
    state.phaseTime += dt;

    // Lissage fluide du regard 1re personne (tourner la tete) + inertie naturelle des mains subjectives !
    const prevYaw = state.headYaw;
    const prevPitch = state.headPitch;
    state.headYaw += (state.targetYaw - state.headYaw) * Math.min(1, dt * 8.0);
    state.headPitch += (state.targetPitch - state.headPitch) * Math.min(1, dt * 8.0);
    state.yawVelocity *= Math.pow(0.06, dt);

    const dYaw = state.headYaw - prevYaw;
    const dPitch = state.headPitch - prevPitch;
    state.swayX = THREE.MathUtils.lerp(state.swayX, clamp(-dYaw * 0.45, -0.06, 0.06), Math.min(1, dt * 10.0));
    state.swayY = THREE.MathUtils.lerp(state.swayY, clamp(dPitch * 0.45, -0.05, 0.05), Math.min(1, dt * 10.0));
    const shakeAmt = state.cameraShake;
    state.cameraShake *= Math.pow(0.03, dt);
    const sx = shakeAmt * Math.sin(clockSec * 52.0);
    const sy = shakeAmt * Math.cos(clockSec * 46.0);
    fpRig.position.set(
      state.swayX + Math.sin(clockSec * 1.6) * 0.006 + sx * 0.25,
      state.swayY + Math.cos(clockSec * 2.2) * 0.008 + sy * 0.25,
      0,
    );

    // 1. ACTE I : Clairiere PBR nocturne en vue 1re personne (Stormbreaker devant soi, main vivante ouverte)
    if (state.phase === 'CHALET_AXE') {
      camera.position.set(sx, 1.72 + sy, 5.8);
      camera.rotation.set(state.headPitch, state.headYaw, 0);
      axeBeacon.scale.setScalar(1 + 0.14 * Math.sin(clockSec * 3.8));
      bifrostImpactLight.position.set(1.35, 2.0, 2.4);
      bifrostImpactLight.intensity = 22 + 8 * Math.sin(clockSec * 4.8);
      impactSteam.update(dt, 1.35, 2.4, false);
      state.handGripAmount = THREE.MathUtils.lerp(state.handGripAmount, 0.16, Math.min(1, dt * 6));
      applyHandFingerGrip(state.handGripAmount, clockSec);
      if (state.fpHumanHand) {
        state.fpHumanHand.position.set(0.26, -0.22, -0.47);
        state.fpHumanHand.rotation.set(0.22, Math.PI + 0.24, -0.14);
      }
    }

    // 2. Marche 1re personne vers Stormbreaker -> les doigts se referment dans la paume -> jaillissement Or/Bleu !
    if (state.phase === 'SUMMON_WALK') {
      const walkU = clamp(state.phaseTime / 1.35, 0, 1);
      const beamU = clamp((state.phaseTime - 0.35) / 1.85, 0, 1);
      const bob = walkU < 1 ? Math.sin(state.phaseTime * 11.5) * 0.055 : 0;

      camera.position.set(
        THREE.MathUtils.lerp(0, 1.05, walkU) + sx,
        1.72 + bob + sy,
        THREE.MathUtils.lerp(5.8, 3.85, walkU),
      );
      camera.lookAt(1.35, 1.25 + beamU * 1.8, 2.4);

      state.handGripAmount = THREE.MathUtils.lerp(state.handGripAmount, walkU > 0.45 ? 0.96 : 0.32, Math.min(1, dt * 7));
      applyHandFingerGrip(state.handGripAmount, clockSec);
      if (state.fpHumanHand) {
        state.fpHumanHand.position.set(0.24 - walkU * 0.08, -0.26 + walkU * 0.07, -0.52 - walkU * 0.10);
      }
      if (state.fpStormbreaker) {
        state.fpStormbreaker.visible = walkU > 0.55;
      }
      verticalBifrost.update(clockSec, Math.sin(beamU * Math.PI * 0.5) * 1.25);
      groundEruption.update(clockSec, clamp((state.phaseTime - 0.40) / 1.35, 0, 1));
      impactSteam.update(dt, 1.35, 2.4, beamU > 0.2);
      bifrostImpactLight.intensity = 28 + beamU * 120;

      if (state.stormbreaker && walkU > 0.55) {
        state.stormbreaker.visible = false;
      }
      if (state.phaseTime >= 2.65) {
        setPhase('BIFROST_GALLERY');
      }
    }

    // 3. ACTE II : Vue 1re Personne sur le Pont Or/Bleu — Stormbreaker fermement serre dans la paume + Regard 360° !
    if (state.phase === 'BIFROST_GALLERY' || state.phase === 'PORTAL_DIVE') {
      const speedBoost = state.phase === 'PORTAL_DIVE' ? 2.6 : 1.0;
      rainbowBridge.update(clockSec, speedBoost);
      lightStreams.update(dt, clockSec, speedBoost);
      portalRing.update(clockSec, state.yawVelocity, state.hoveredPortalId);

      state.handGripAmount = THREE.MathUtils.lerp(state.handGripAmount, 0.96, Math.min(1, dt * 8));
      applyHandFingerGrip(state.handGripAmount, clockSec);
      if (state.fpHumanHand) {
        state.fpHumanHand.position.set(0.25, -0.21 + Math.sin(clockSec * 2.4) * 0.012, -0.46);
        state.fpHumanHand.rotation.set(0.26, Math.PI + 0.26, -0.12);
      }
      if (state.stormbreaker) state.stormbreaker.visible = true;

      if (state.phase === 'PORTAL_DIVE' && state.divingPortal) {
        const wp = new THREE.Vector3();
        state.divingPortal.getWorldPosition(wp);
        const u = clamp(state.phaseTime / 0.82, 0, 1);
        const ease = u * u * (3 - 2 * u);
        camera.position.lerpVectors(new THREE.Vector3(0, 0.36, 0), wp.clone().multiplyScalar(0.56), ease);
        camera.lookAt(wp);
      } else {
        // Position subjective au centre du cylindre : tourner la tete (camera.rotation.y) fait balayer les 360° autour du pont !
        const walkStride = Math.sin(clockSec * 3.2) * 0.018;
        camera.position.set(0, 0.36 + walkStride, -state.forwardOffset * 0.65);
        camera.rotation.set(state.headPitch, state.headYaw, 0);
      }
    }

    // 4. ACTE III & IV : Stormbreaker plante dans la neige + Eruption Or/Bleue 3D du sol + Gant rigge 12 os -> SNAP !
    if (state.phase === 'AURORA_GAUNTLET' || state.phase === 'GAUNTLET_FPS' || state.phase === 'SNAP_WHITE') {
      aurora.update(clockSec);

      const beamStrength = state.phase === 'AURORA_GAUNTLET' ? 0.90 : (state.phase === 'GAUNTLET_FPS' ? 0.58 : 0.30);
      verticalBifrost.update(clockSec, beamStrength);
      const sealReveal = state.phase === 'AURORA_GAUNTLET' ? clamp(0.35 + state.phaseTime / 1.0, 0, 1) : 1.0;
      groundEruption.update(clockSec, sealReveal);
      impactSteam.update(dt, -0.85, -0.25, true);
      bifrostImpactLight.position.set(-0.85, 2.1, -0.25);
      bifrostImpactLight.intensity = 28 * beamStrength;

      if (state.phase === 'AURORA_GAUNTLET') {
        camera.position.set(1.25 + sx, 1.84 + sy, 4.35);
        camera.rotation.set(state.headPitch, state.headYaw, 0);
        // La pointe de Stormbreaker est plantee physiquement au coeur de l'eruption Or/Bleue dans la neige !
        if (state.stormbreaker) {
          const dropU = clamp(state.phaseTime / 0.38, 0, 1);
          state.stormbreaker.visible = true;
          state.stormbreaker.position.set(-0.85, THREE.MathUtils.lerp(2.4, 0.92, dropU * dropU), -0.25);
          state.stormbreaker.rotation.set(0.14, 0.42, -0.22);
        }
        state.handGripAmount = THREE.MathUtils.lerp(state.handGripAmount, 0.22, Math.min(1, dt * 6));
        applyHandFingerGrip(state.handGripAmount, clockSec);

        if (state.hangarGauntlet) {
          state.hangarGauntlet.position.y = 2.02 + Math.sin(clockSec * 2.2) * 0.06;
          state.hangarGauntlet.rotation.y = Math.PI + Math.sin(clockSec * 1.1) * 0.35;
          updateJewels(state.hangarGems, clockSec, 1.15);
        }
        altarHalo.scale.setScalar(1.0 + 0.12 * Math.sin(clockSec * 3.5));
      }

      if (state.phase === 'GAUNTLET_FPS' || state.phase === 'SNAP_WHITE') {
        state.equipTransition = clamp(state.equipTransition + dt * 1.6, 0, 1);
        const eqEase = state.equipTransition * state.equipTransition * (3 - 2 * state.equipTransition);
        // Tu t'es avance juste devant/sous le Hangar : tu peux tourner la tete a 360° avec le Gant sur ta main devant toi !
        camera.position.set(
          THREE.MathUtils.lerp(1.25, 0, eqEase),
          THREE.MathUtils.lerp(1.84, 2.02, eqEase),
          THREE.MathUtils.lerp(4.35, -3.35, eqEase),
        );
        camera.rotation.set(state.headPitch, state.headYaw, 0);

        if (snapRift.visible) {
          snapRift.rotation.z = Math.sin(clockSec * 1.4) * 0.06;
          snapRift.scale.set(2.7 + 0.25 * Math.sin(clockSec * 3.0), 0.56 + 0.08 * Math.cos(clockSec * 2.5), 0.25);
        }

        if (state.fpGauntlet) {
          const baseX = state.phase === 'SNAP_WHITE' ? -0.52 : 0.30;
          const baseY = state.phase === 'SNAP_WHITE' ? -0.26 : -0.19;
          const baseZ = state.phase === 'SNAP_WHITE' ? -0.86 : -0.74;
          const baseRotY = state.phase === 'SNAP_WHITE' ? Math.PI + 0.44 : Math.PI + 0.28;

          if (!state.snapping) {
            state.fpGauntlet.position.x = THREE.MathUtils.lerp(state.fpGauntlet.position.x, baseX, Math.min(1, dt * 8.0));
            state.fpGauntlet.position.y = THREE.MathUtils.lerp(state.fpGauntlet.position.y, baseY, Math.min(1, dt * 8.0));
            state.fpGauntlet.position.z = THREE.MathUtils.lerp(state.fpGauntlet.position.z, baseZ, Math.min(1, dt * 8.0));
            state.fpGauntlet.rotation.set(0.10, baseRotY + Math.sin(clockSec * 0.9) * 0.06, -0.06);
            state.fpGauntlet.scale.setScalar(0.195);
            applyGauntletSnapPose(-1, clockSec);
            updateJewels(state.fpGems, clockSec, state.activeStoneId ? 1.45 : 1.0);
            gauntletArcs.update(clockSec, state.activeStoneId ? 0.75 : 0.38);
          } else {
            // CINEMATIQUE DU SNAP 1RE PERSONNE : les doigts du Gant rigge 12 os s'articulent et CLAQUENT reellement !
            state.snapAnim += dt;
            const u = clamp(state.snapAnim / 0.95, 0, 1);
            const raise = Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5);
            const snapKick = u > 0.62 ? Math.sin(((u - 0.62) / 0.38) * Math.PI) : 0;

            state.fpGauntlet.position.set(
              THREE.MathUtils.lerp(baseX, 0.04, raise),
              THREE.MathUtils.lerp(baseY, -0.18, raise) - snapKick * 0.07,
              THREE.MathUtils.lerp(baseZ, -0.62, raise) + snapKick * 0.05,
            );
            state.fpGauntlet.rotation.set(
              0.18 + snapKick * 0.42,
              Math.PI + 0.24 - snapKick * 0.28,
              -0.06 - snapKick * 0.36,
            );
            state.fpGauntlet.scale.setScalar(0.23 * (1 + snapKick * 0.12));
            applyGauntletSnapPose(u, clockSec);
            updateJewels(state.fpGems, clockSec, 1.4 + u * 2.8);
            gauntletArcs.update(clockSec, 0.45 + u * 0.85);

            if (state.snapAnim >= 0.95) {
              state.snapping = false;
              state.cameraShake = 0.12;
              setPhase('SNAP_WHITE');
            }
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
    equipGauntlet,
    triggerSnap,
    highlightStone,
    exitPortalDive,
    dispose,
  };
}
