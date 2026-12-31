/**
 * @file fireworks.js
 * @brief Controleur principal de l'Odyssee 2027 : Stormbreaker -> Pont Bifrost 360 -> Snap Gant -> Cartes Amis & Web Audio.
 */

import { createPlaybackState, toggleSnow, replayState } from './timeline.js';
import { createBifrostWorld } from './bifrost-world.js';
import { createSkyVfx } from './sky-vfx.js';
import { FRIENDS_CARDS_2027 } from './events-2026.js';

let audioCtx = null;

/**
 * @brief Synthetiseur Web Audio leger (< 1 Ko, zero MP3 requis) pour l'impact Bifrost, le Snap et les Pierres.
 * @param {'summon'|'portal'|'snap'|'stone'} kind Effet sonore.
 * @return {void}
 */
function playCosmicSfx(kind) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);

  if (kind === 'snap') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.18);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now);
    osc.stop(now + 0.23);
    return;
  }
  osc.type = kind === 'summon' ? 'sawtooth' : 'sine';
  osc.frequency.setValueAtTime(kind === 'summon' ? 72 : 340, now);
  osc.frequency.exponentialRampToValueAtTime(kind === 'summon' ? 280 : 680, now + 0.42);
  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
  osc.start(now);
  osc.stop(now + 0.46);
}

/**
 * @brief Demarre l'experience interactive Nouvel An 2027 en boucle rAF unique.
 * @return {void}
 */
export function startNewYearShow() {
  const glCanvas = document.getElementById('scene-3d');
  const vfxCanvas = document.getElementById('vfx-canvas');
  const snowBtn = document.getElementById('snow-toggle');
  const replayBtn = document.getElementById('replay-btn');
  const announcer = document.getElementById('live-announcer');
  const stageLabel = document.getElementById('stage-label');
  const promptBanner = document.getElementById('prompt-banner');
  const storyKicker = document.getElementById('story-kicker');
  const promptText = document.getElementById('prompt-text');
  const actionCta = document.getElementById('action-cta');
  const snapFlash = document.getElementById('snap-flash');
  const sanctuary = document.getElementById('friends-sanctuary');
  const cardsGrid = document.getElementById('cards-grid');
  const eventModal = document.getElementById('event-modal');
  const friendZoom = document.getElementById('friend-zoom');
  const pillBtns = Array.from(document.querySelectorAll('.pill-btn'));
  const mqReduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  let pb = createPlaybackState({ snowEnabled: true, reducedMotion: mqReduced.matches });
  let clockSec = 0;
  let lastTs = performance.now();
  let rafId = 0;

  const vfx = createSkyVfx(vfxCanvas);

  const syncPhaseUi = (phase) => {
    for (const b of pillBtns) {
      const match = b.dataset.phase === phase
        || (phase === 'SUMMON_WALK' && b.dataset.phase === 'CHALET_AXE')
        || (phase === 'GAUNTLET_FPS' && b.dataset.phase === 'AURORA_GAUNTLET');
      b.classList.toggle('is-active', match);
    }
    if (sanctuary) sanctuary.hidden = phase !== 'SNAP_WHITE';
    if (promptBanner) promptBanner.hidden = phase === 'SNAP_WHITE' || phase === 'PORTAL_DIVE';

    const copy = {
      CHALET_AXE: [
        '1 · L\'Abri & Stormbreaker (Vue 1re Personne)',
        'ACTE I · VUE SUBJECTIVE · TOURNE LA TÊTE À 360°',
        'Glisse pour tourner la tête autour de la clairière et du hangar en charpente. Clique sur Stormbreaker devant ta main pour appeler le Bifröst.',
        'Saisir Stormbreaker ⚡',
      ],
      SUMMON_WALK: [
        '1 · La Frappe du Bifröst',
        'ASCENSION · LE FAISCEAU PERCUTE LA NEIGE',
        'Ta main saisit Stormbreaker : le Bifröst déchire le ciel, s\'enfonce dans la neige et t\'emporte sur le Pont Arc-en-Ciel...',
        'Traversée...',
      ],
      BIFROST_GALLERY: [
        '2 · Pont Bifröst (Vue 1re Personne · 360°)',
        'ACTE II · TA MAIN & LE BIFRÖST DEVANT TOI',
        'Avance sur le Pont Arc-en-Ciel en vue 1re personne : tourne la tête à 360° pour explorer les 8 ouvertures de 2026 ou clique pour entrer dedans.',
        'Atterrir en 2027 →',
      ],
      PORTAL_DIVE: [
        '2 · Chapitre Marquant de 2026',
        'MÉMOIRE VIVANTE · OUVERTURE DIMENSIONNELLE',
        'Un événement marquant de 2026 s\'ouvre devant toi.',
        'Continuer',
      ],
      AURORA_GAUNTLET: [
        '3 · Impact Bifröst & Gant sous le Hangar',
        'ACTE III · LE BIFRÖST RENTRE DANS LE SOL',
        'La pointe de Stormbreaker perce la neige et fait jaillir des fissures d\'or et de bleu électrique. Sous la charpente illuminée, le Gant de l\'Infini t\'attend sur son socle.',
        'Équiper le Gant sous le Hangar 🧤',
      ],
      GAUNTLET_FPS: [
        '3 · Gant Équipé (Vue 1re Personne)',
        'SOUS LE HANGAR · LES 6 PIERRES SUR TA MAIN',
        'Le Gant de l\'Infini est sur ta main ! Tourne la tête à 360° sous la charpente du hangar puis claque des doigts pour ouvrir 2027.',
        'Claquer des doigts (SNAP) 🫰',
      ],
      SNAP_WHITE: [
        '4 · Faille 2027 & Sanctuaire des Proches',
        'ACTE IV · 1ER JANVIER 2027 · 00:00',
        'La faille temporelle s\'est ouverte sur 2027. Choisis une carte : ta main gantée projette l\'énergie de sa Pierre d\'Infini.',
        'Revoir le Hangar & le Gant',
      ],
    };
    const [lbl, kick, txt, cta] = copy[phase] || copy.CHALET_AXE;
    if (stageLabel) stageLabel.textContent = lbl;
    if (storyKicker) storyKicker.textContent = kick;
    if (promptText) promptText.textContent = txt;
    if (actionCta) actionCta.textContent = cta;
    if (announcer) announcer.textContent = `${lbl}. ${txt}`;

    if (phase === 'SNAP_WHITE' && snapFlash && !pb.reducedMotion) {
      snapFlash.classList.add('is-blinding');
      window.setTimeout(() => snapFlash.classList.remove('is-blinding'), 420);
      vfx.burstAt(window.innerWidth * 0.5, window.innerHeight * 0.25);
    }
  };

  const openEventModal = (ev) => {
    playCosmicSfx('portal');
    if (!eventModal) return;
    document.getElementById('ev-badge').textContent = ev.badge;
    document.getElementById('ev-title').textContent = ev.title;
    document.getElementById('ev-date').textContent = ev.date;
    document.getElementById('ev-summary').textContent = ev.summary;
    eventModal.hidden = false;
  };

  const world = mqReduced.matches
    ? null
    : createBifrostWorld(glCanvas, {
      onReady: () => document.documentElement.classList.add('scene-ready'),
      onError: () => document.documentElement.classList.add('webgl-fallback'),
      onOpenEvent: openEventModal,
      onPhaseChange: syncPhaseUi,
    });

  if (!world) document.documentElement.classList.add('webgl-fallback');

  // Construction DOM securisee via createElement et textContent des 6 Cartes Cadeaux Amis liees aux 6 Pierres
  if (cardsGrid) {
    for (const card of FRIENDS_CARDS_2027) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'friend-card';
      const st = document.createElement('span');
      st.className = 'fc-stone';
      st.style.color = card.stoneColor;
      st.textContent = `◆ ${card.stoneName}`;
      const ti = document.createElement('span');
      ti.className = 'fc-title';
      ti.textContent = card.title;
      const rc = document.createElement('span');
      rc.className = 'fc-rec';
      rc.textContent = `Pour : ${card.recipient}`;
      btn.append(st, ti, rc);

      btn.addEventListener('click', () => {
        playCosmicSfx('stone');
        if (world) world.highlightStone(card.stone);
        document.getElementById('zc-stone').textContent = `◆ Amplifié par la ${card.stoneName}`;
        document.getElementById('zc-stone').style.color = card.stoneColor;
        document.getElementById('zc-title').textContent = card.title;
        document.getElementById('zc-recipient').textContent = `Dédié à : ${card.recipient}`;
        document.getElementById('zc-message').textContent = card.message;
        const box = document.getElementById('zoom-card-box');
        if (box) box.style.borderColor = card.stoneColor;
        if (friendZoom) friendZoom.hidden = false;
      });
      cardsGrid.appendChild(btn);
    }
  }

  document.getElementById('ev-close')?.addEventListener('click', () => {
    if (eventModal) eventModal.hidden = true;
    world?.exitPortalDive();
    syncPhaseUi('BIFROST_GALLERY');
  });

  document.getElementById('ev-next-act')?.addEventListener('click', () => {
    if (eventModal) eventModal.hidden = true;
    world?.setPhase('AURORA_GAUNTLET');
  });

  document.getElementById('zc-close')?.addEventListener('click', () => {
    if (friendZoom) friendZoom.hidden = true;
    world?.highlightStone(null);
  });

  actionCta?.addEventListener('click', () => {
    if (!world) return;
    const ph = world.getPhase();
    if (ph === 'CHALET_AXE') {
      playCosmicSfx('summon');
      world.setPhase('SUMMON_WALK');
    } else if (ph === 'BIFROST_GALLERY') {
      playCosmicSfx('summon');
      world.setPhase('AURORA_GAUNTLET');
    } else if (ph === 'AURORA_GAUNTLET') {
      playCosmicSfx('stone');
      world.equipGauntlet();
    } else if (ph === 'GAUNTLET_FPS') {
      playCosmicSfx('snap');
      world.triggerSnap();
    } else if (ph === 'SNAP_WHITE') {
      world.setPhase('AURORA_GAUNTLET');
    }
  });

  window.addEventListener('keydown', (ev) => {
    if (!world) return;
    if (ev.key === 'ArrowLeft' || ev.key === 'q' || ev.key === 'a') world.rotateView(-42, 0);
    else if (ev.key === 'ArrowRight' || ev.key === 'd') world.rotateView(42, 0);
    else if (ev.key === 'ArrowUp' || ev.key === 'z' || ev.key === 'w') world.advanceBridge(12);
    else if (ev.key === 'ArrowDown' || ev.key === 's') world.advanceBridge(-12);
  });

  for (const b of pillBtns) {
    b.addEventListener('click', () => {
      if (eventModal) eventModal.hidden = true;
      if (friendZoom) friendZoom.hidden = true;
      world?.setPhase(b.dataset.phase);
    });
  }

  // Rotation cylindrique 360 fluide (drag souris/tactile + molette) & clic raycasting sur les ouvertures
  let dragging = false;
  let downX = 0, downY = 0, lastX = 0, lastY = 0, movedDist = 0;

  glCanvas?.addEventListener('pointerdown', (ev) => {
    dragging = true;
    downX = lastX = ev.clientX;
    downY = lastY = ev.clientY;
    movedDist = 0;
  });

  window.addEventListener('pointermove', (ev) => {
    vfx.setPointer(ev.clientX, ev.clientY);
    if (!world) return;
    if (dragging) {
      const dx = ev.clientX - lastX;
      const dy = ev.clientY - lastY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      movedDist += Math.hypot(dx, dy);
      world.rotateView(dx, dy);
    } else {
      world.pickAt(ev.clientX, ev.clientY, false);
    }
  }, { passive: true });

  window.addEventListener('pointerup', (ev) => {
    if (!dragging) return;
    dragging = false;
    if (movedDist < 7 && world) {
      const handled = world.pickAt(ev.clientX, ev.clientY, true);
      if (handled) playCosmicSfx(world.getPhase() === 'SUMMON_WALK' ? 'summon' : 'portal');
      else if (!pb.reducedMotion) vfx.burstAt(ev.clientX, ev.clientY);
    }
  });

  window.addEventListener('wheel', (ev) => {
    if (!world) return;
    if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) world.rotateView(-ev.deltaX * 0.6, 0);
    else {
      world.rotateView(-ev.deltaY * 0.42, 0);
      world.advanceBridge(-ev.deltaY * 0.15);
    }
  }, { passive: true });

  snowBtn?.addEventListener('click', () => {
    pb = toggleSnow(pb);
    snowBtn.setAttribute('aria-pressed', String(pb.snowEnabled));
    snowBtn.textContent = pb.snowEnabled ? 'Neige : ON' : 'Neige : OFF';
  });

  replayBtn?.addEventListener('click', () => {
    pb = replayState(pb);
    vfx.reset();
    if (eventModal) eventModal.hidden = true;
    if (friendZoom) friendZoom.hidden = true;
    world?.setPhase('CHALET_AXE');
  });

  window.addEventListener('resize', () => {
    world?.resize(window.innerWidth, window.innerHeight);
    vfx.resize(window.innerWidth, window.innerHeight);
  }, { passive: true });

  syncPhaseUi(world ? world.getPhase() : 'SNAP_WHITE');

  const tick = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    clockSec += dt;
    if (world) world.update(dt, clockSec);
    const ph = world ? world.getPhase() : 'SNAP_WHITE';
    const inCosmicTunnel = ph === 'BIFROST_GALLERY' || ph === 'PORTAL_DIVE';
    vfx.update(dt, inCosmicTunnel ? { ...pb, snowEnabled: false } : pb, clockSec);
    rafId = window.requestAnimationFrame(tick);
  };
  rafId = window.requestAnimationFrame(tick);
}

startNewYearShow();
