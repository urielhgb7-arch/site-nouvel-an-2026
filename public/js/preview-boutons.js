/**
 * @file preview-boutons.js
 * @brief Physique magnetique des boutons diegetiques (dont Eclipse Solaire-Lunaire),
 *        aperçu en direct des chiffres glissants de cote et vers le bas, et simulation des 3 dernieres secondes.
 */

import { createSoundEngine } from './sound-engine.js';

/**
 * @brief Anime le remplacement par chiffre (arrivee laterale + descente) dans le laboratoire.
 * @param {HTMLElement|null} el Conteneur du nombre.
 * @param {string} nextVal Chaine a 2 chiffres.
 * @param {boolean} reduced True si prefers-reduced-motion.
 */
function updateLabSlidingDigits(el, nextVal, reduced) {
  if (!el) return;
  const prev = el.getAttribute('data-value') || '';
  el.setAttribute('data-value', nextVal);
  if (reduced || el.children.length !== nextVal.length) {
    el.replaceChildren();
    for (const ch of nextVal) {
      const slot = document.createElement('span');
      slot.className = 'lab-digit-slot';
      const gl = document.createElement('span');
      gl.className = 'lab-digit-glyph';
      gl.textContent = ch;
      slot.appendChild(gl);
      el.appendChild(slot);
    }
    return;
  }
  for (let i = 0; i < nextVal.length; i += 1) {
    if (prev[i] === nextVal[i]) continue;
    const slot = el.children[i];
    if (!slot) continue;
    const oldGl = slot.querySelector('.lab-digit-glyph:not(.is-out)');
    if (oldGl) {
      oldGl.classList.remove('is-in');
      oldGl.classList.add('is-out');
      window.setTimeout(() => oldGl.remove(), 450);
    }
    const nextGl = document.createElement('span');
    nextGl.className = 'lab-digit-glyph is-in';
    nextGl.textContent = nextVal[i];
    slot.appendChild(nextGl);
  }
}

/**
 * @brief Initialise l'atelier interactif des boutons et du decompte cinetique.
 */
function initInteractiveLab() {
  const sound = createSoundEngine();
  const toast = document.getElementById('selection-toast');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Apercu vivant du decompte cinetique (arrivee de cote + descente)
  const demoMm = document.getElementById('demo-mm');
  const demoSs = document.getElementById('demo-ss');
  let demoCounter = 59 * 60 + 58;
  const tickDemoClock = () => {
    const mm = String(Math.floor(demoCounter / 60)).padStart(2, '0');
    const ss = String(demoCounter % 60).padStart(2, '0');
    updateLabSlidingDigits(demoMm, mm, reduced);
    updateLabSlidingDigits(demoSs, ss, reduced);
    demoCounter = demoCounter <= 1 ? (59 * 60 + 59) : (demoCounter - 1);
  };
  tickDemoClock();
  window.setInterval(tickDemoClock, 1000);

  // Fond etoile subtil
  const cvs = /** @type {HTMLCanvasElement|null} */ (document.getElementById('lab-sky'));
  const ctx = cvs?.getContext('2d');
  if (cvs && ctx && !reduced) {
    const resize = () => {
      cvs.width = window.innerWidth;
      cvs.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);
    const stars = Array.from({ length: 80 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 0.6 + Math.random() * 1.5,
      p: Math.random() * Math.PI * 2,
    }));
    const draw = (ts) => {
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      for (const s of stars) {
        ctx.globalAlpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(ts * 0.0018 + s.p));
        ctx.fillStyle = '#FFE8B8';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      window.requestAnimationFrame(draw);
    };
    window.requestAnimationFrame(draw);
  }

  // Physique magnetique + spotlight curseur sur tous les boutons .btn-spell
  document.querySelectorAll('.btn-spell').forEach((btn) => {
    btn.addEventListener('pointermove', (ev) => {
      const r = btn.getBoundingClientRect();
      const x = ev.clientX - r.left;
      const y = ev.clientY - r.top;
      const dx = (x - r.width * 0.5) * 0.20;
      const dy = (y - r.height * 0.5) * 0.26;
      /** @type {HTMLElement} */ (btn).style.setProperty('--mx', `${x.toFixed(1)}px`);
      /** @type {HTMLElement} */ (btn).style.setProperty('--my', `${y.toFixed(1)}px`);
      /** @type {HTMLElement} */ (btn).style.setProperty('--tx', `${dx.toFixed(1)}px`);
      /** @type {HTMLElement} */ (btn).style.setProperty('--ty', `${dy.toFixed(1)}px`);
    });
    btn.addEventListener('pointerleave', () => {
      /** @type {HTMLElement} */ (btn).style.setProperty('--tx', '0px');
      /** @type {HTMLElement} */ (btn).style.setProperty('--ty', '0px');
    });
    btn.addEventListener('click', () => {
      sound.unlock();
      btn.classList.remove('is-rippling');
      void /** @type {HTMLElement} */ (btn).offsetWidth;
      btn.classList.add('is-rippling');
      const stage = btn.closest('[data-choice]');
      if (stage && toast) {
        sound.playCardTone();
        toast.textContent = `Bouton testé : ${stage.getAttribute('data-choice')}.`;
      }
    });
  });

  // Simulation en direct des 3 dernieres secondes (03 -> 02 -> 01 -> 2027) avec battement cardiaque sub-grave
  document.querySelectorAll('[data-run-finale]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.unlock();
      const code = btn.getAttribute('data-run-finale');
      const box = document.querySelector(`[data-box="${code}"]`);
      const digit = document.querySelector(`[data-digit="${code}"]`);
      if (!box || !digit) return;

      box.classList.remove('is-climax');
      const seq = [
        { t: 0, txt: '03', beat: 3 },
        { t: 1000, txt: '02', beat: 2 },
        { t: 2000, txt: '01', beat: 1 },
        { t: 3000, txt: '2027', climax: true },
      ];
      seq.forEach((step) => {
        window.setTimeout(() => {
          digit.textContent = step.txt;
          if (step.beat) {
            sound.playHeartbeat(step.beat);
          }
          if (step.climax) {
            box.classList.add('is-climax');
            sound.playBurst(1.15, true);
            sound.playChime();
            if (toast) {
              toast.textContent = `Mise en scène ${code} testée avec succès.`;
            }
          }
        }, step.t);
      });
    });
  });
}

initInteractiveLab();
