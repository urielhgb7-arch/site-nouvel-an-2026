/**
 * @file scene-3d.js
 * @brief Charge et anime la scene 3D Blender (GLB) avec Three.js (MIT, auto-heberge).
 */

import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { PERF_LIMITS } from './config.js';
import { clamp, getSixFadeProgress, getSevenDropProgress, getFinaleFlashAlpha } from './timeline.js';

/**
 * @brief Cree une voute etoilee 3D profonde autour de la clairiere hivernale.
 * @param {THREE.Scene} scene Scene Three.js cible.
 * @param {number} count Nombre d'etoiles.
 * @return {THREE.Points} Nuage d'etoiles.
 */
function createStarfield(scene, count) {
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  let seed = 2027;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i += 1) {
    const theta = rnd() * Math.PI * 2;
    const phi = Math.acos(0.08 + rnd() * 0.92);
    const r = 46 + rnd() * 18;
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.cos(phi) + 2;
    pos[i * 3 + 2] = -Math.abs(r * Math.sin(phi) * Math.sin(theta)) * 0.85 - 2 + (rnd() - 0.5) * 16;
    const tint = rnd();
    if (tint > 0.86) {
      col[i * 3] = 0.98;
      col[i * 3 + 1] = 0.84;
      col[i * 3 + 2] = 0.52;
    } else if (tint > 0.78) {
      col[i * 3] = 0.94;
      col[i * 3 + 1] = 0.45;
      col[i * 3 + 2] = 0.50;
    } else {
      const b = 0.78 + rnd() * 0.22;
      col[i * 3] = b * 0.94;
      col[i * 3 + 1] = b * 0.97;
      col[i * 3 + 2] = b;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.34,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const stars = new THREE.Points(geo, mat);
  scene.add(stars);
  return stars;
}

/**
 * @brief Applique une transparence securisee a un groupe ou mesh de chiffre 3D.
 * @param {THREE.Object3D|null} obj Objet cible.
 * @param {number} opacity Opacite [0, 1].
 * @return {void}
 */
function setObjectOpacity(obj, opacity) {
  if (!obj) return;
  obj.visible = opacity > 0.02;
  obj.traverse((child) => {
    if (!child.isMesh || !child.material) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const m of mats) {
      m.transparent = opacity < 0.99;
      m.opacity = opacity;
    }
  });
}

/**
 * @brief Initialise le moteur WebGL Three.js et charge public/assets/scene-nouvel-an.glb.
 * @param {HTMLCanvasElement|null} canvas Canvas WebGL cible.
 * @param {() => void} onReady Callback appele une fois le modele 3D charge.
 * @param {(err: unknown) => void} onError Callback en cas d'echec WebGL ou GLB.
 * @return {{update: Function, resize: Function, setPointer: Function, triggerShake: Function, dispose: Function}|null} Controleur 3D.
 */
export function createScene3D(canvas, onReady, onError) {
  if (!canvas) return null;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (err) {
    onError(err);
    return null;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#060B18');
  scene.fog = new THREE.FogExp2('#081126', 0.022);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.2, 120);
  const basePos = new THREE.Vector3(0, 2.85, 13.6);
  const baseTarget = new THREE.Vector3(0, 4.75, -4.8);
  camera.position.copy(basePos);
  camera.lookAt(baseTarget);

  // Eclairage DA 60/28/9/3 : lune bleutee, lueur chaude du pavillon, accent rubis
  const hemi = new THREE.HemisphereLight('#9AB8E8', '#14233C', 0.72);
  scene.add(hemi);

  const moon = new THREE.DirectionalLight('#DCE8FF', 1.65);
  moon.position.set(10, 18, 12);
  scene.add(moon);

  const hearth = new THREE.PointLight('#FFCC7D', 42, 24, 1.5);
  hearth.position.set(0, 2.35, -4.5);
  scene.add(hearth);

  const ruby = new THREE.PointLight('#F0525E', 18, 18, 1.4);
  ruby.position.set(0, 7.6, -4.8);
  scene.add(ruby);

  const crowdFill = new THREE.DirectionalLight('#C8DCF8', 0.65);
  crowdFill.position.set(0, 4.5, 14);
  scene.add(crowdFill);

  const stars = createStarfield(scene, window.innerWidth < PERF_LIMITS.mobileBreakpoint ? 420 : 880);

  const state = {
    disposed: false,
    loaded: false,
    px: 0,
    py: 0,
    shake: 0,
    lastLanded: false,
    num2a: null,
    num0: null,
    num2b: null,
    num6: null,
    num7: null,
    num6Home: null,
    num7Home: null,
    chars: [],
    width: 1,
    height: 1,
  };

  const loader = new GLTFLoader();
  loader.load(
    '/assets/scene-nouvel-an.glb',
    (gltf) => {
      if (state.disposed) return;
      const root = gltf.scene;
      scene.add(root);

      root.traverse((obj) => {
        if (obj.name.startsWith('Char_')) {
          state.chars.push({ obj, baseY: obj.position.y, baseRotZ: obj.rotation.z, phase: state.chars.length * 0.92 });
        }
        if (obj.name === 'Num_2a') state.num2a = obj;
        if (obj.name === 'Num_0') state.num0 = obj;
        if (obj.name === 'Num_2b') state.num2b = obj;
        if (obj.name === 'Num_6') {
          state.num6 = obj;
          state.num6Home = obj.position.clone();
        }
        if (obj.name === 'Num_7') {
          state.num7 = obj;
          state.num7Home = obj.position.clone();
        }
      });

      // Amelioration des materiaux emissifs des chiffres pour lisibilite nocturne
      for (const n of [state.num2a, state.num0, state.num2b, state.num6, state.num7]) {
        if (!n) continue;
        n.traverse((child) => {
          if (!child.isMesh || !child.material) return;
          child.material = child.material.clone();
          if (n === state.num7) {
            child.material.emissive = new THREE.Color('#FF8C42');
            child.material.emissiveIntensity = 0.85;
          } else if (n === state.num6) {
            child.material.emissive = new THREE.Color('#6F89B8');
            child.material.emissiveIntensity = 0.35;
          } else {
            child.material.emissive = new THREE.Color('#BDD4F8');
            child.material.emissiveIntensity = 0.45;
          }
        });
      }

      state.loaded = true;
      onReady();
    },
    undefined,
    (err) => {
      if (!state.disposed) onError(err);
    },
  );

  const resize = (w, h) => {
    state.width = Math.max(1, w);
    state.height = Math.max(1, h);
    const dpr = Math.min(window.devicePixelRatio || 1, PERF_LIMITS.maxDpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(state.width, state.height, false);
    camera.aspect = state.width / state.height;
    // Recule legerement sur ecrans etroits (320px/390px) pour garder tous les sapins & le groupe
    camera.fov = state.width < 520 ? 58 : state.width < 820 ? 48 : 45;
    basePos.z = state.width < 520 ? 15.8 : 14.6;
    baseTarget.y = state.width < 520 ? 4.35 : 5.45;
    camera.updateProjectionMatrix();
  };

  const setPointer = (nx, ny) => {
    state.px = clamp(nx, -1, 1);
    state.py = clamp(ny, -1, 1);
  };

  const triggerShake = (amount) => {
    state.shake = Math.max(state.shake, amount);
  };

  const update = (dt, pb, clockSec) => {
    if (state.disposed) return;
    const rm = pb.reducedMotion;
    const tMs = pb.elapsedMs;

    // Scintillement doux des etoiles et pulsation chaleureuse du pavillon
    stars.rotation.y = rm ? 0 : clockSec * 0.008;
    hearth.intensity = rm ? 42 : 39 + Math.sin(clockSec * 2.4) * 5.2;
    const flashBoost = getFinaleFlashAlpha(tMs, rm) * 2.4;
    ruby.intensity = (rm ? 18 : 16 + Math.sin(clockSec * 1.9 + 1.1) * 3.5) + flashBoost * 16;
    moon.intensity = 1.65 + flashBoost * 1.4;

    // Camera cinemagraphique douce + parallaxe pointeur + micro-secousse impact
    const dolly = rm ? 0.55 : clamp(tMs / 30000, 0, 1);
    const sx = state.shake > 0.001 && !rm ? (Math.random() - 0.5) * state.shake : 0;
    const sy = state.shake > 0.001 && !rm ? (Math.random() - 0.5) * state.shake * 0.8 : 0;
    state.shake *= Math.pow(0.08, dt);

    const targetX = (rm ? 0 : state.px * 0.85) + (rm ? 0 : Math.sin(clockSec * 0.22) * 0.32);
    const targetY = basePos.y + dolly * 0.42 + (rm ? 0 : -state.py * 0.35);
    const targetZ = basePos.z - dolly * 0.95;
    camera.position.x += (targetX - camera.position.x) * Math.min(1, dt * 3.2) + sx;
    camera.position.y += (targetY - camera.position.y) * Math.min(1, dt * 3.2) + sy;
    camera.position.z += (targetZ - camera.position.z) * Math.min(1, dt * 2.2);
    camera.lookAt(baseTarget.x + state.px * 0.25, baseTarget.y + dolly * 0.35, baseTarget.z);

    // Chiffres 2026 -> 2027 (le 6 s'effrite et disparait, le 7 tombe du ciel)
    if (state.loaded) {
      const sixFade = rm ? 1 : getSixFadeProgress(tMs);
      const sevenDrop = rm ? 1 : getSevenDropProgress(tMs);

      if (state.num6 && state.num6Home) {
        state.num6.position.y = state.num6Home.y - sixFade * sixFade * 3.4;
        state.num6.rotation.z = -sixFade * 0.48;
        state.num6.rotation.x = sixFade * 0.35;
        setObjectOpacity(state.num6, 1 - sixFade);
      }

      if (state.num7 && state.num7Home) {
        // Rebond elastique subtil a l'atterrissage du 7
        let ease = 1;
        if (sevenDrop < 1) {
          const c1 = 1.45;
          const c3 = c1 + 1;
          ease = 1 + c3 * Math.pow(sevenDrop - 1, 3) + c1 * Math.pow(sevenDrop - 1, 2);
        }
        const dropOffset = (1 - ease) * 14.5;
        state.num7.position.y = state.num7Home.y + dropOffset;
        state.num7.rotation.z = (1 - clamp(sevenDrop, 0, 1)) * 0.32;
        setObjectOpacity(state.num7, clamp(sevenDrop * 2.6, 0, 1));
        if (sevenDrop >= 0.92 && !state.lastLanded && !rm) {
          state.lastLanded = true;
          triggerShake(0.42);
        }
        if (sevenDrop < 0.2) state.lastLanded = false;
      }

      // Animation festive subtile des personnages (balancement & bond joyeux en epilogue)
      const excitement = pb.stage === 'S4_GRAND_FINALE' || pb.stage === 'S5_EPILOGUE' ? 1.8 : 0.7;
      for (const c of state.chars) {
        if (rm) {
          c.obj.position.y = c.baseY;
          c.obj.rotation.z = c.baseRotZ;
          continue;
        }
        const wave = Math.sin(clockSec * (1.8 + excitement * 0.45) + c.phase);
        c.obj.position.y = c.baseY + Math.max(0, wave) * 0.045 * excitement;
        c.obj.rotation.z = c.baseRotZ + Math.sin(clockSec * 1.2 + c.phase) * 0.025;
      }
    }

    renderer.render(scene, camera);
  };

  const dispose = () => {
    state.disposed = true;
    renderer.dispose();
  };

  resize(window.innerWidth, window.innerHeight);
  return { update, resize, setPointer, triggerShake, dispose };
}
