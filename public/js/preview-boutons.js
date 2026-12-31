/**
 * @file preview-boutons.js
 * @brief Physique magnetique des 4 systemes de boutons + simulation interactive des 3 dernieres secondes (son + visuel).
 */

import { createSoundEngine } from './sound-engine.js';

function initInteractiveLab() {
  const sound = createSoundEngine();
  const toast = document.getElementById('selection-toast');

  // Fond etoile & reflets d'eau subtils
  const cvs = document.getElementById('lab-sky');
  const ctx = cvs?.getContext('2d');
  if (cvs && ctx && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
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
      const dx = (x - r.width * 0.5) * 0.22;
      const dy = (y - r.height * 0.5) * 0.28;
      btn.style.setProperty('--mx', `${x.toFixed(1)}px`);
      btn.style.setProperty('--my', `${y.toFixed(1)}px`);
      btn.style.setProperty('--tx', `${dx.toFixed(1)}px`);
      btn.style.setProperty('--ty', `${dy.toFixed(1)}px`);
    });
    btn.addEventListener('pointerleave', () => {
      btn.style.setProperty('--tx', '0px');
      btn.style.setProperty('--ty', '0px');
    });
    btn.addEventListener('click', () => {
      sound.unlock();
      btn.classList.remove('is-rippling');
      void btn.offsetWidth;
      btn.classList.add('is-rippling');
      const stage = btn.closest('[data-choice]');
      if (stage && toast) {
        sound.playCardTone();
        toast.textContent = `Bouton sélectionné : ${stage.getAttribute('data-choice')} — teste aussi une simulation 03 → 00 ci-dessous !`;
      }
    });
  });

  // Simulation en direct des 3 dernieres secondes (03 -> 02 -> 01 -> 2027) avec battement cardiaque sub-grave !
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
              toast.textContent = `Mise en scène ${code} testée ! Dis-moi dans le chat ton duo préféré (ex. « Bouton 01 + Finale A »).`;
            }
          }
        }, step.t);
      });
    });
  });
}

initInteractiveLab();
