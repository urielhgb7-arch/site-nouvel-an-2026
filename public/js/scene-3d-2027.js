/**
 * @file scene-3d-2027.js
 * @brief Experience 3D Three.js pour « Minuit 2027 · Le Sanctuaire Cache » :
 *        - Clairiere PBR nocturne & hangar bois couvert (scene-nouvel-an.glb sans mannequin plastique),
 *        - Nuages 3D volumetriques illumines dynamiquement par chaque explosion de feu d'artifice,
 *        - Petales lumineux flottants liberes a l'ouverture de 2026 -> 2027,
 *        - Camera subjective qui suit le regard et s'eleve vers les feux d'artifice puis revele le sanctuaire cache
 *          et ses cadeaux flottants au-dessus de l'autel.
 */

import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { WISHES, FIREWORK_PALETTE } from './config.js';
import { buildCinematicNightEnv } from './bifrost-shaders.js';

/**
 * @brief Genere une texture circulaire douce en Canvas pour les nuages 3D, etincelles et petales.
 * @param {'cloud'|'spark'|'petal'} kind Type de sprite.
 * @return {THREE.CanvasTexture} Texture Three.js.
 */
function createSoftSprite(kind) {
  const size = kind === 'cloud' ? 128 : 64;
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
  } else {
    const grad = ctx.createRadialGradient(mid, mid, kind === 'cloud' ? 4 : 1, mid, mid, mid);
    if (kind === 'cloud') {
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      grad.addColorStop(0.45, 'rgba(200, 218, 255, 0.22)');
      grad.addColorStop(1, 'rgba(12, 22, 46, 0)');
    } else {
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.32, 'rgba(255, 232, 168, 0.72)');
      grad.addColorStop(1, 'rgba(255, 180, 72, 0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @brief Initialise le monde 3D complet de « Minuit 2027 · Le Sanctuaire Cache ».
 * @param {HTMLCanvasElement|null} canvas Canvas WebGL plein ecran.
 * @param {{sound?: object, reducedMotion?: boolean, onActChange?: (act: string) => void, onWishChange?: (label: string, color: string, xPct: number, yPct: number) => void, onReady?: () => void}} options Options.
 * @return {object|null} API de pilotage de la scene 3D.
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
  renderer.toneMappingExposure = 1.08;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const pmrem = new THREE.PMREMGenerator(renderer);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#040814');
  scene.environment = buildCinematicNightEnv(THREE, pmrem);
  scene.fog = new THREE.FogExp2('#050A18', 0.036);

  const camera = new THREE.PerspectiveCamera(56, 1, 0.1, 220);
  camera.rotation.order = 'YXZ';
  camera.position.set(0, 1.85, 8.2);

  // Eclairages : clair de lune froid + sanctuaire cache ambre + eclair dynamique de feu d'artifice
  const hemi = new THREE.HemisphereLight('#7AA8F0', '#0B162E', 0.62);
  const moon = new THREE.DirectionalLight('#CCE0FF', 1.05);
  moon.position.set(8, 18, 10);
  const pineRim = new THREE.DirectionalLight('#60AFFF', 0.55);
  pineRim.position.set(-10, 8, -12);
  const sanctuaryWarm = new THREE.PointLight('#FFB04E', 2.0, 20, 1.3);
  sanctuaryWarm.position.set(0, 2.75, -6.0);
  const altarGlow = new THREE.PointLight('#48B8FF', 0.8, 10.5, 1.35);
  altarGlow.position.set(0, 2.25, -5.85);
  const burstLight = new THREE.PointLight('#FFD06A', 0, 56, 1.12);
  burstLight.position.set(0, 10, -4);
  scene.add(hemi, moon, pineRim, sanctuaryWarm, altarGlow, burstLight);

  const cloudTex = createSoftSprite('cloud');
  const sparkTex = createSoftSprite('spark');
  const petalTex = createSoftSprite('petal');

  // Ciel etoile 3D
  const isMobileInit = window.innerWidth < 640;
  const starCount = isMobileInit ? 520 : 1150;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const r = 46 + Math.random() * 58;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = Math.abs(r * Math.cos(ph)) * 0.82 + 2.5;
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#EEF5FF', size: 0.32, transparent: true, opacity: 0.9 })));

  // Nuages 3D volumetriques flottants (se teintent avec chaque explosion !)
  const cloudGroup = new THREE.Group();
  const clouds = [];
  const cloudMatBase = new THREE.Color('#283C66');
  const cloudClusterCount = isMobileInit ? 7 : 12;
  for (let i = 0; i < cloudClusterCount; i += 1) {
    const cx = (Math.random() - 0.5) * 44;
    const cy = 9.5 + Math.random() * 7.5;
    const cz = -14 - Math.random() * 18;
    const puffs = isMobileInit ? 3 : 4;
    for (let j = 0; j < puffs; j += 1) {
      const mat = new THREE.SpriteMaterial({
        map: cloudTex,
        color: cloudMatBase.clone(),
        transparent: true,
        opacity: 0.38 + Math.random() * 0.16,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const sc = 8.5 + Math.random() * 7.0;
      sp.scale.set(sc * 1.45, sc * 0.72, 1);
      sp.position.set(cx + (Math.random() - 0.5) * 6.5, cy + (Math.random() - 0.5) * 1.8, cz + (Math.random() - 0.5) * 3.5);
      cloudGroup.add(sp);
      clouds.push({ sp, mat, vx: 0.25 + Math.random() * 0.45 });
    }
  }
  scene.add(cloudGroup);

  // Neige 3D douce reactive au regard
  const snowCount = isMobileInit ? 220 : 480;
  const snowPos = new Float32Array(snowCount * 3);
  const snowVel = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i += 1) {
    snowPos[i * 3] = (Math.random() - 0.5) * 32;
    snowPos[i * 3 + 1] = Math.random() * 16;
    snowPos[i * 3 + 2] = -12 + Math.random() * 24;
    snowVel[i] = 0.7 + Math.random() * 1.25;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ map: sparkTex, color: '#E8F2FF', size: 0.16, transparent: true, opacity: 0.8, depthWrite: false }),
  );
  scene.add(snowPoints);

  // Petales lumineux flottants (liberes quand 2026 s'ouvre !)
  const petalCount = isMobileInit ? 120 : 260;
  const petalPos = new Float32Array(petalCount * 3);
  const petalVel = new Float32Array(petalCount * 3);
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
  const petalMat = new THREE.PointsMaterial({
    map: petalTex,
    color: '#FFE3A8',
    size: 0.34,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const petalPoints = new THREE.Points(petalGeo, petalMat);
  scene.add(petalPoints);
  let petalsActive = false;

  // --- ORBITE DES 6 PIERRES D'INFINITE (facon l'Ancien / Smart Hulk : anneaux dores + flux bleu celeste) ---
  const floatingGifts = new THREE.Group();
  floatingGifts.position.set(0, 2.38, -6.05);
  floatingGifts.visible = false;

  const timelineRings = [];
  const ringSpecs = [
    { r: 1.05, tiltX: Math.PI * 0.48, tiltZ: 0.14, col: '#FFD46E', op: 0.62 },
    { r: 1.18, tiltX: Math.PI * 0.54, tiltZ: -0.22, col: '#58C4FF', op: 0.46 },
    { r: 0.82, tiltX: Math.PI * 0.36, tiltZ: 0.35, col: '#FFE4A3', op: 0.38 },
  ];
  for (const spec of ringSpecs) {
    const rMat = new THREE.MeshBasicMaterial({
      color: spec.col,
      transparent: true,
      opacity: spec.op,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rMesh = new THREE.Mesh(new THREE.TorusGeometry(spec.r, 0.014, 8, 72), rMat);
    rMesh.rotation.set(spec.tiltX, 0, spec.tiltZ);
    floatingGifts.add(rMesh);
    timelineRings.push({ mesh: rMesh, mat: rMat, baseOp: spec.op });
  }

  const giftOrbs = [];
  const stoneDefs = [
    { id: 'card-space', color: '#2998FF', geo: new THREE.OctahedronGeometry(0.15, 0) },
    { id: 'card-power', color: '#A845FF', geo: new THREE.OctahedronGeometry(0.14, 1) },
    { id: 'card-reality', color: '#FF2E4C', geo: new THREE.DodecahedronGeometry(0.135, 0) },
    { id: 'card-time', color: '#1CF06A', geo: new THREE.OctahedronGeometry(0.145, 0) },
    { id: 'card-mind', color: '#FFD22E', geo: new THREE.OctahedronGeometry(0.16, 1) },
    { id: 'card-soul', color: '#FF7B1C', geo: new THREE.DodecahedronGeometry(0.135, 0) },
  ];
  for (let i = 0; i < stoneDefs.length; i += 1) {
    const sd = stoneDefs[i];
    const holder = new THREE.Group();
    const crystal = new THREE.Mesh(
      sd.geo,
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(sd.color),
        emissive: new THREE.Color(sd.color),
        emissiveIntensity: 1.35,
        metalness: 0.25,
        roughness: 0.12,
      }),
    );
    crystal.scale.set(0.85, 1.35, 0.72);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sparkTex,
      color: sd.color,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    halo.scale.set(0.75, 0.75, 1);
    holder.userData = { stoneId: sd.id };
    holder.add(crystal, halo);
    floatingGifts.add(holder);
    giftOrbs.push({ id: sd.id, holder, halo, crystal, angle: (i / stoneDefs.length) * Math.PI * 2, index: i });
  }
  scene.add(floatingGifts);
  let removedStoneId = null;

  /**
   * @brief Quand une Pierre est retiree, tout s'assombrit vers le noir ; quand elle est remise, la lueur bleue & dorée revient.
   * @param {string|null} stoneId Identifiant de la carte/pierre retiree, ou null.
   */
  const setStoneRemoved = (stoneId) => {
    removedStoneId = stoneId || null;
  };

  // Systeme de feux d'artifice 3D (fusees + gerbes d'etincelles additives)
  const sparks = [];
  const sparkGeo = new THREE.BufferGeometry();
  const maxSparks = isMobileInit ? 750 : 1600;
  const spPos = new Float32Array(maxSparks * 3);
  const spCol = new Float32Array(maxSparks * 3);
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
  const sparkMat = new THREE.PointsMaterial({
    map: sparkTex,
    size: 0.34,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkCloud = new THREE.Points(sparkGeo, sparkMat);
  sparkCloud.frustumCulled = false;
  scene.add(sparkCloud);

  const rockets = [];
  const rocketGeo = new THREE.SphereGeometry(0.11, 8, 8);
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  // Chargement du decor PBR 3D (clairiere + hangar bois couvert + sapins boreaux avec feuillage detaille)
  const loader = new GLTFLoader();
  loader.load('/assets/scene-nouvel-an.glb', (gltf) => {
    gltf.scene.traverse((obj) => {
      if (obj.name.startsWith('Num_')) obj.visible = false;
      if (obj.isMesh && obj.material) {
        const isPine = obj.name.toLowerCase().includes('pine') || (obj.material.name || '').toLowerCase().includes('needle');
        obj.material.envMapIntensity = isPine ? 0.45 : 0.30;
        if (isPine && obj.material.normalScale) obj.material.normalScale.set(1.6, 1.6);
        if (isPine) obj.material.roughness = 0.72;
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

  // Etat global
  let act = reducedMotion ? 'SANCTUARY' : 'ARRIVAL';
  let actTime = 0;
  let elapsed = 0;
  let lastTs = 0;
  let rafId = 0;
  let disposed = false;
  let snowEnabled = true;
  let width = window.innerWidth;
  let height = window.innerHeight;
  let targetYaw = 0;
  let targetPitch = 0.14;
  let camYaw = 0;
  let camPitch = 0.14;
  let lookBiasYaw = 0;
  let lookBiasPitch = 0.18;
  let burstColor = new THREE.Color('#FFD06A');
  let burstPower = 0;
  let scheduled = [];
  let autoTimer = 0;

  /**
   * @brief Active et disperse les petales lumineux tout autour de la clairiere lors de l'ouverture de 2026.
   */
  const releasePetals = () => {
    petalsActive = true;
    for (let i = 0; i < petalCount; i += 1) {
      petalPos[i * 3] = (Math.random() - 0.5) * 16;
      petalPos[i * 3 + 1] = 2.5 + Math.random() * 8.5;
      petalPos[i * 3 + 2] = -6 + Math.random() * 14;
      petalVel[i * 3] = (Math.random() - 0.5) * 0.9;
      petalVel[i * 3 + 1] = -0.35 - Math.random() * 0.55;
      petalVel[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
    }
    petalGeo.attributes.position.needsUpdate = true;
  };

  /**
   * @brief Projette un feu d'artifice 3D avec lumiere dynamique illuminant les nuages et les sapins.
   * @param {THREE.Vector3} origin Point d'explosion 3D.
   * @param {string} hex Couleur hex.
   * @param {number} power Multiplicateur de taille.
   * @param {string|null} wishLabel Voeu affiche dans le ciel au point d'impact.
   */
  const explodeAt = (origin, hex, power = 1.0, wishLabel = null) => {
    const c = new THREE.Color(hex);
    const gold = new THREE.Color('#FFE099');
    burstColor.copy(c);
    burstPower = Math.min(1.0, 0.72 * power);
    burstLight.position.copy(origin);
    burstLight.color.copy(c);
    burstLight.intensity = 65 * power;
    sound?.playBurst(0.75 * power, power >= 1.25);

    // Oriente doucement la camera vers la derniere explosion pendant la celebration
    if (act === 'CELEBRATION') {
      lookBiasYaw = Math.max(-0.55, Math.min(0.55, -origin.x * 0.032));
      lookBiasPitch = Math.max(0.16, Math.min(0.52, (origin.y - 3.5) * 0.036));
    }

    const count = Math.round((isMobileInit ? 52 : 98) * power);
    for (let i = 0; i < count; i += 1) {
      if (sparks.length >= maxSparks) sparks.shift();
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const spd = (3.8 + Math.random() * 5.8) * power;
      const mixGold = Math.random() < 0.25 ? gold : c;
      sparks.push({
        x: origin.x,
        y: origin.y,
        z: origin.z,
        vx: Math.sin(ph) * Math.cos(th) * spd,
        vy: Math.cos(ph) * spd,
        vz: Math.sin(ph) * Math.sin(th) * spd,
        r: mixGold.r,
        g: mixGold.g,
        b: mixGold.b,
        life: 0,
        maxLife: 1.45 + Math.random() * 1.15,
      });
    }

    if (wishLabel) {
      const projected = origin.clone().project(camera);
      const xPct = Math.max(18, Math.min(82, (projected.x * 0.5 + 0.5) * 100));
      const yPct = Math.max(16, Math.min(54, (-projected.y * 0.5 + 0.5) * 100));
      options.onWishChange?.(wishLabel, hex, xPct, yPct);
    }
  };

  /**
   * @brief Lance une fusee 3D qui monte vers le ciel avant d'exploser.
   * @param {number} tx Position cible X.
   * @param {number} ty Position cible Y.
   * @param {number} tz Position cible Z.
   * @param {string} [hex] Couleur hex.
   * @param {number} [power] Puissance.
   * @param {string|null} [wishLabel] Voeu lie a l'explosion.
   */
  const launch3D = (tx, ty, tz, hex, power = 1.0, wishLabel = null) => {
    const color = hex || FIREWORK_PALETTE[Math.floor(Math.random() * FIREWORK_PALETTE.length)];
    const mesh = new THREE.Mesh(rocketGeo, new THREE.MeshBasicMaterial({ color: '#FFF0C2' }));
    const sx = tx + (Math.random() - 0.5) * 2.5;
    mesh.position.set(sx, 0.2, tz + (Math.random() - 0.5) * 1.5);
    scene.add(mesh);
    rockets.push({
      mesh,
      sx,
      sy: 0.2,
      sz: mesh.position.z,
      tx,
      ty,
      tz,
      t: 0,
      dur: 0.72 + Math.random() * 0.28,
      color,
      power,
      wishLabel,
    });
    sound?.playWhoosh();
  };

  /**
   * @brief Declenche la choregraphie complete : ouverture de 2026 en petales -> 7 voeux dans le ciel -> revelation du sanctuaire cache.
   */
  const startCelebration = () => {
    sound?.unlock();
    if (act === 'CELEBRATION') return;
    if (reducedMotion) {
      act = 'SANCTUARY';
      floatingGifts.visible = true;
      options.onActChange?.('SANCTUARY');
      return;
    }
    act = 'CELEBRATION';
    actTime = 0;
    scheduled = [];
    floatingGifts.visible = false;
    options.onActChange?.('CELEBRATION');
    sound?.playChime();
    releasePetals();

    // Salve d'ouverture + 2026 -> 2027
    scheduled.push({ at: 0.25, fn: () => launch3D(-4.5, 10.5, -10, '#FFD06A', 1.15, '2026 → 2027') });
    scheduled.push({ at: 0.9, fn: () => launch3D(4.8, 11.2, -11, '#72D6FF', 1.08, null) });

    // 7 voeux dans differentes zones du ciel pour que le regard suive le mouvement !
    WISHES.forEach((wish, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const tx = side * (3.2 + (i % 3) * 2.1);
      const ty = 8.8 + (i % 3) * 1.9;
      const tz = -11 - (i % 2) * 3.5;
      scheduled.push({
        at: 2.3 + i * 2.05,
        fn: () => launch3D(tx, ty, tz, wish.color, 1.05, wish.label),
      });
    });

    // Bouquet final puis revelation douce du sanctuaire couvert et des cadeaux flottants
    scheduled.push({
      at: 17.2,
      fn: () => {
        launch3D(0, 12.2, -12, '#FFD06A', 1.42, 'Bonne année 2027');
        launch3D(-6.2, 10.8, -11, '#72D6FF', 1.2, null);
        launch3D(6.2, 10.8, -11, '#FF9AB0', 1.2, null);
      },
    });
    scheduled.push({
      at: 19.6,
      fn: () => {
        act = 'SANCTUARY';
        actTime = 0;
        lookBiasYaw = 0;
        lookBiasPitch = 0.04;
        floatingGifts.visible = true;
        options.onActChange?.('SANCTUARY');
        sound?.playChime();
      },
    });
  };

  /**
   * @brief Rejoue l'experience depuis la clairiere silencieuse.
   */
  const replay = () => {
    scheduled = [];
    petalsActive = false;
    petalMat.opacity = 0;
    floatingGifts.visible = false;
    lookBiasYaw = 0;
    lookBiasPitch = 0.14;
    act = reducedMotion ? 'SANCTUARY' : 'ARRIVAL';
    actTime = 0;
    if (act === 'SANCTUARY') floatingGifts.visible = true;
    options.onActChange?.(act);
  };

  const resize = () => {
    width = Math.max(320, window.innerWidth);
    height = Math.max(320, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = width < 560 ? 64 : 55;
    camera.updateProjectionMatrix();
  };

  const setPointerLook = (normX, normY) => {
    targetYaw = -normX * 0.48;
    targetPitch = -normY * 0.28;
  };

  const tapAt = (clientX, clientY, onGiftClick) => {
    sound?.unlock();
    ndc.x = (clientX / width) * 2 - 1;
    ndc.y = -(clientY / height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    if (act === 'SANCTUARY' && floatingGifts.visible) {
      const hits = raycaster.intersectObjects(floatingGifts.children, true);
      if (hits.length > 0) {
        onGiftClick?.();
        return;
      }
    }

    const dir = raycaster.ray.direction.clone();
    const dist = 16;
    const hitPt = raycaster.ray.origin.clone().addScaledVector(dir, dist);
    launch3D(hitPt.x, Math.max(6.2, hitPt.y), Math.min(-6, hitPt.z), undefined, 1.0, null);
  };

  const tick = (ts) => {
    if (disposed) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    elapsed += dt;
    actTime += dt;

    // Sequence programmee
    if (act === 'CELEBRATION') {
      for (let i = scheduled.length - 1; i >= 0; i -= 1) {
        if (actTime >= scheduled[i].at) {
          const item = scheduled[i];
          scheduled.splice(i, 1);
          item.fn();
        }
      }
    } else if (act === 'SANCTUARY' && !reducedMotion) {
      autoTimer += dt;
      if (autoTimer >= 3.4) {
        autoTimer = 0;
        launch3D((Math.random() - 0.5) * 14, 9.5 + Math.random() * 4.5, -11 - Math.random() * 5, undefined, 0.9, null);
      }
    }

    // Revelation du sanctuaire + effet L'Ancien (quand une Pierre est retiree, tout vire au noir ; remise = flux bleu & or)
    const isDarkVoid = Boolean(removedStoneId);
    const revealed = act === 'SANCTUARY' ? 1 : (act === 'CELEBRATION' ? Math.min(0.65, actTime / 18) : 0);
    const bgTarget = new THREE.Color(isDarkVoid ? '#000000' : (act === 'SANCTUARY' ? '#051126' : '#040814'));
    scene.background.lerp(bgTarget, Math.min(1, dt * 3.5));
    scene.fog.color.copy(scene.background);
    scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, isDarkVoid ? 0.055 : (act === 'SANCTUARY' ? 0.015 : 0.030), dt * 2.2);
    sanctuaryWarm.intensity = THREE.MathUtils.lerp(sanctuaryWarm.intensity, isDarkVoid ? 0.8 : (2.5 + revealed * 40.0), dt * 2.6);
    altarGlow.intensity = THREE.MathUtils.lerp(altarGlow.intensity, isDarkVoid ? 0.1 : (0.8 + revealed * 24.0), dt * 2.6);
    hemi.intensity = THREE.MathUtils.lerp(hemi.intensity, isDarkVoid ? 0.08 : 0.62, dt * 2.6);

    // Camera fluide : regarde en l'air pendant les feux, puis s'avance vers le sanctuaire revele
    const goalPos = act === 'SANCTUARY'
      ? new THREE.Vector3(0, 1.92, -0.35)
      : (act === 'CELEBRATION' ? new THREE.Vector3(0, 1.85, 5.4) : new THREE.Vector3(0, 1.85, 8.2));
    camera.position.lerp(goalPos, Math.min(1, dt * 1.15));
    camYaw = THREE.MathUtils.lerp(camYaw, lookBiasYaw + targetYaw, Math.min(1, dt * 3.8));
    camPitch = THREE.MathUtils.lerp(camPitch, lookBiasPitch + targetPitch, Math.min(1, dt * 3.8));
    camera.rotation.set(camPitch, camYaw, 0);

    // Eclairage dynamique des nuages 3D par le feu d'artifice
    burstPower *= Math.pow(0.20, dt);
    burstLight.intensity *= Math.pow(0.18, dt);
    for (const c of clouds) {
      c.sp.position.x += c.vx * dt;
      if (c.sp.position.x > 26) c.sp.position.x = -26;
      c.mat.color.copy(cloudMatBase).lerp(burstColor, burstPower * 0.72);
    }

    // Neige 3D
    snowPoints.visible = snowEnabled;
    if (snowEnabled) {
      const arr = snowGeo.attributes.position.array;
      for (let i = 0; i < snowCount; i += 1) {
        arr[i * 3 + 1] -= snowVel[i] * dt;
        arr[i * 3] += Math.sin(elapsed * 0.7 + i) * 0.18 * dt;
        if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 15.5;
      }
      snowGeo.attributes.position.needsUpdate = true;
    }

    // Petales flottants
    if (petalsActive) {
      petalMat.opacity = Math.min(0.88, petalMat.opacity + dt * 0.65);
      const arr = petalGeo.attributes.position.array;
      for (let i = 0; i < petalCount; i += 1) {
        arr[i * 3] += (petalVel[i * 3] + Math.sin(elapsed * 1.3 + i) * 0.35) * dt;
        arr[i * 3 + 1] += petalVel[i * 3 + 1] * dt;
        arr[i * 3 + 2] += petalVel[i * 3 + 2] * dt;
        if (arr[i * 3 + 1] < 0.2) arr[i * 3 + 1] = 10.5;
      }
      petalGeo.attributes.position.needsUpdate = true;
    }

    // Orbite des 6 Pierres d'Infini et anneaux holographiques dores/bleus
    if (floatingGifts.visible) {
      for (let i = 0; i < timelineRings.length; i += 1) {
        const rg = timelineRings[i];
        rg.mesh.rotation.z += (i % 2 === 0 ? 0.28 : -0.22) * dt;
        rg.mat.opacity = THREE.MathUtils.lerp(rg.mat.opacity, isDarkVoid ? 0.06 : rg.baseOp, Math.min(1, dt * 3.5));
      }
      for (const g of giftOrbs) {
        const isRemoved = removedStoneId === g.id;
        const ang = g.angle + elapsed * 0.48;
        const radius = isRemoved ? 0.0 : 1.02;
        const targetY = isRemoved ? 0.55 : Math.sin(elapsed * 1.8 + g.index) * 0.16;
        g.holder.position.lerp(new THREE.Vector3(Math.cos(ang) * radius, targetY, Math.sin(ang) * radius), Math.min(1, dt * 5.0));
        g.crystal.rotation.y = elapsed * 1.2 + g.index;
        g.crystal.scale.set(0.85, 1.35, 0.72).multiplyScalar(isRemoved ? 1.55 : 1.0);
        g.halo.material.opacity = THREE.MathUtils.lerp(g.halo.material.opacity, isRemoved ? 1.0 : (isDarkVoid ? 0.18 : 0.85), Math.min(1, dt * 4.0));
      }
    }

    // Fusees 3D
    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      const rk = rockets[i];
      rk.t += dt;
      const u = Math.min(1, rk.t / rk.dur);
      const ease = 1 - (1 - u) * (1 - u);
      rk.mesh.position.set(
        THREE.MathUtils.lerp(rk.sx, rk.tx, u),
        THREE.MathUtils.lerp(rk.sy, rk.ty, ease),
        THREE.MathUtils.lerp(rk.sz, rk.tz, u),
      );
      if (u >= 1) {
        scene.remove(rk.mesh);
        rk.mesh.geometry?.dispose?.();
        explodeAt(new THREE.Vector3(rk.tx, rk.ty, rk.tz), rk.color, rk.power, rk.wishLabel);
        rockets.splice(i, 1);
      }
    }

    // Etincelles 3D
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const sp = sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      sp.vx *= Math.pow(0.28, dt);
      sp.vy = sp.vy * Math.pow(0.32, dt) - 3.6 * dt;
      sp.vz *= Math.pow(0.28, dt);
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;
    }
    for (let i = 0; i < maxSparks; i += 1) {
      const idx = i * 3;
      if (i < sparks.length) {
        const sp = sparks[i];
        const fade = Math.max(0, 1 - sp.life / sp.maxLife);
        spPos[idx] = sp.x;
        spPos[idx + 1] = sp.y;
        spPos[idx + 2] = sp.z;
        spCol[idx] = sp.r * fade;
        spCol[idx + 1] = sp.g * fade;
        spCol[idx + 2] = sp.b * fade;
      } else {
        spPos[idx] = 0;
        spPos[idx + 1] = -999;
        spPos[idx + 2] = 0;
      }
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.color.needsUpdate = true;

    renderer.render(scene, camera);
    rafId = window.requestAnimationFrame(tick);
  };

  resize();
  window.addEventListener('resize', resize);
  if (reducedMotion) floatingGifts.visible = true;
  rafId = window.requestAnimationFrame(tick);

  return {
    startCelebration,
    replay,
    tapAt,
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
