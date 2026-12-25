/**
 * @file fireworks.js
 * @brief Moteur leger de feux d'artifice 2D pour le passage au 1er janvier 2027.
 */

const PALETTE = ['#FFE29A', '#F3BE5B', '#F47E87', '#9AD0FF', '#FFFFFF', '#C6A8FF'];

/**
 * @brief Demarre les explosions de feux d'artifice sur le canvas plein ecran.
 * @param {HTMLCanvasElement|null} canvas Element canvas cible.
 * @return {void}
 */
function startFireworks(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0;
  let height = 0;
  let dpr = 1;
  /** @type {Array<{ x: number, y: number, vx: number, vy: number, color: string, life: number, maxLife: number, r: number }>} */
  const sparks = [];
  /** @type {Array<{ x: number, y: number, vy: number, targetY: number, color: string }>} */
  const rockets = [];

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  /**
   * @brief Declenche une explosion circulaire d'etincelles a la position donnee.
   * @param {number} x Position X en pixels.
   * @param {number} y Position Y en pixels.
   * @param {string} color Couleur dominante.
   * @return {void}
   */
  const burst = (x, y, color) => {
    const count = width < 600 ? 44 : 78;
    for (let i = 0; i < count; i += 1) {
      if (sparks.length > 650) sparks.shift();
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.16;
      const speed = 60 + Math.random() * (width < 600 ? 150 : 230);
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: i % 5 === 0 ? '#FFFFFF' : color,
        life: 0,
        maxLife: 1.05 + Math.random() * 0.85,
        r: 1.5 + Math.random() * 2.1,
      });
    }
  };

  /**
   * @brief Lance une fusee ascendante vers une hauteur aleatoire ou ciblee.
   * @param {number} [x] Position horizontale facultative.
   * @param {number} [targetY] Hauteur d'explosion facultative.
   * @return {void}
   */
  const launchRocket = (x, targetY) => {
    if (reducedMotion) {
      burst(x ?? width * 0.5, targetY ?? height * 0.35, PALETTE[0]);
      return;
    }
    const rx = x ?? width * (0.14 + Math.random() * 0.72);
    const ry = targetY ?? height * (0.14 + Math.random() * 0.36);
    rockets.push({
      x: rx,
      y: height + 10,
      vy: -(420 + Math.random() * 190),
      targetY: ry,
      color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
    });
  };

  resize();
  window.addEventListener('resize', resize, { passive: true });
  canvas.addEventListener('pointerdown', (ev) => {
    const color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    burst(ev.clientX, ev.clientY, color);
  });

  if (reducedMotion) {
    burst(width * 0.35, height * 0.3, '#FFE29A');
    burst(width * 0.65, height * 0.28, '#9AD0FF');
    ctx.clearRect(0, 0, width, height);
    for (const s of sparks) {
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return;
  }

  // Salve d'ouverture immediate des l'arrivee a minuit
  burst(width * 0.5, height * 0.32, '#FFE29A');
  window.setTimeout(() => burst(width * 0.28, height * 0.36, '#F47E87'), 180);
  window.setTimeout(() => burst(width * 0.72, height * 0.30, '#9AD0FF'), 320);

  let last = performance.now();
  let spawnAcc = 0;

  const tick = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    spawnAcc += dt;
    if (spawnAcc > 0.75) {
      spawnAcc = 0;
      launchRocket();
    }

    ctx.fillStyle = 'rgba(6, 10, 22, 0.22)';
    ctx.fillRect(0, 0, width, height);

    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      const r = rockets[i];
      r.y += r.vy * dt;
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
      if (r.y <= r.targetY) {
        burst(r.x, r.y, r.color);
        rockets.splice(i, 1);
      }
    }

    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      s.vy += 120 * dt;
      s.vx *= 0.985;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const ratio = 1 - s.life / s.maxLife;
      ctx.globalAlpha = ratio;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * (0.4 + 0.6 * ratio), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    window.requestAnimationFrame(tick);
  };
  window.requestAnimationFrame(tick);
}

startFireworks(document.getElementById('fireworks-canvas'));
