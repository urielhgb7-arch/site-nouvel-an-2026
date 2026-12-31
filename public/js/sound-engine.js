/**
 * @file sound-engine.js
 * @brief Moteur audio Web Audio API ultra-realiste pour « Veillée au Lac » :
 *        - Clapotis discret du lac nocturne en continu + « ploc » doux a la pose d'une lanterne,
 *        - Feux d'artifice vecus en vrai : depart mortier, sifflement, delai son/lumiere,
 *          onde de choc poitrine, grondement d'echo en montagne et crepitements secs decales,
 *        - Battement cardiaque grave 03 -> 02 -> 01 et nappe harmonique chaude a minuit.
 */

/**
 * @brief Cree le moteur sonore cinematographique debloque au premier geste utilisateur.
 * @return {object} API audio complete.
 */
export function createSoundEngine() {
  let ctx = null;
  let noiseBuf = null;
  let enabled = true;
  let lakeGain = null;
  let lakeSrc = null;
  let lakeLfo = null;

  const ensureContext = () => {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      const len = Math.floor(ctx.sampleRate * 3.0);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        // Leger melange bruit blanc + bruit brun pour grain naturel d'eau et de poudre
        lastOut = (lastOut + 0.04 * white) / 1.04;
        data[i] = white * 0.72 + lastOut * 1.4;
      }
    } catch {
      // Web Audio indisponible sur cet appareil.
      ctx = null;
    }
    return ctx;
  };

  /**
   * @brief Demarre le clapotis discret du lac de nuit (bruit filtre module tres lentement).
   */
  const ensureLakeAmbience = () => {
    const ac = ensureContext();
    if (!ac || !noiseBuf || ac.state !== 'running' || lakeSrc) return;
    try {
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;

      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 285;
      lp.Q.value = 0.7;

      const lfo = ac.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.16;
      const lfoDepth = ac.createGain();
      lfoDepth.gain.value = 115;
      lfo.connect(lfoDepth).connect(lp.frequency);

      const g = ac.createGain();
      g.gain.value = enabled ? 0.042 : 0.0001;

      src.connect(lp).connect(g).connect(ac.destination);
      src.start();
      lfo.start();
      lakeSrc = src;
      lakeLfo = lfo;
      lakeGain = g;
    } catch {
      // Ambiance ignoree si audio verrouille.
    }
  };

  const syncLakeGain = () => {
    if (!ctx || !lakeGain) return;
    const now = ctx.currentTime;
    lakeGain.gain.cancelScheduledValues(now);
    lakeGain.gain.setTargetAtTime(enabled ? 0.042 : 0.0001, now, 0.25);
  };

  const unlock = () => {
    const ac = ensureContext();
    if (ac && ac.state === 'suspended') {
      ac.resume().then(() => {
        ensureLakeAmbience();
        syncLakeGain();
      }).catch(() => {
        // Ignore jusqu'au prochain geste direct.
      });
    } else {
      ensureLakeAmbience();
      syncLakeGain();
    }
  };

  /**
   * @brief « Ploc » doux et organique quand une lanterne ou une goutte touche l'eau.
   * @param {number} [intensity] Intensite [0.3..1.4].
   */
  const playWaterPlop = (intensity = 0.85) => {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac || ac.state !== 'running') return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(195 + Math.random() * 55, now);
    osc.frequency.exponentialRampToValueAtTime(520 + Math.random() * 140, now + 0.075);
    osc.frequency.exponentialRampToValueAtTime(150, now + 0.14);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(0.068 * Math.min(1.4, intensity), now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.16);
    osc.connect(g).connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  };

  /**
   * @brief Battement cardiaque sub-grave + aspiration d'air pour 03 -> 02 -> 01.
   * @param {number} secLeft Seconde restante (3, 2 ou 1).
   */
  const playHeartbeat = (secLeft = 3) => {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac || ac.state !== 'running') return;
    const now = ac.currentTime;
    const intensity = secLeft === 1 ? 1.28 : (secLeft === 2 ? 1.05 : 0.84);

    [0, 0.19].forEach((offset, idx) => {
      const osc = ac.createOscillator();
      osc.type = 'sine';
      const baseFreq = idx === 0 ? 66 : 50;
      osc.frequency.setValueAtTime(baseFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(26, now + offset + 0.3);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime((idx === 0 ? 0.24 : 0.15) * intensity, now + offset + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.36);
      osc.connect(g).connect(ac.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.38);
    });

    if (secLeft === 1 && noiseBuf) {
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      const filt = ac.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(260, now);
      filt.frequency.exponentialRampToValueAtTime(1400, now + 0.92);
      filt.Q.value = 2.2;
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.0008, now);
      ng.gain.exponentialRampToValueAtTime(0.09, now + 0.88);
      ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.98);
      src.connect(filt).connect(ng).connect(ac.destination);
      src.start(now);
      src.stop(now + 1.0);
    }
  };

  /**
   * @brief Depart de mortier et sifflement de fusee montant vers le ciel.
   */
  const playWhoosh = () => {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac || !noiseBuf || ac.state !== 'running') return;
    const now = ac.currentTime;

    // Coup de mortier sourd
    const thump = ac.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(125, now);
    thump.frequency.exponentialRampToValueAtTime(38, now + 0.12);
    const tg = ac.createGain();
    tg.gain.setValueAtTime(0.095, now);
    tg.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);
    thump.connect(tg).connect(ac.destination);
    thump.start(now);
    thump.stop(now + 0.15);

    // Sifflement aerodynamique
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620 + Math.random() * 180, now);
    filter.frequency.exponentialRampToValueAtTime(1900 + Math.random() * 450, now + 0.62);
    filter.Q.value = 4.5;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.036, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.72);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(now);
    src.stop(now + 0.74);
  };

  /**
   * @brief Micro-crepitement sec d'etoiles pyrotechniques.
   * @param {AudioContext} ac Contexte Web Audio.
   * @param {number} atTime Instant AudioContext.
   * @param {number} vol Volume relatif.
   */
  const scheduleCrackleBurst = (ac, atTime, vol) => {
    if (!noiseBuf) return;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800 + Math.random() * 1900;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.001, atTime);
    g.gain.linearRampToValueAtTime(0.065 * vol, atTime + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0006, atTime + 0.055 + Math.random() * 0.04);
    src.connect(hp).connect(g).connect(ac.destination);
    src.start(atTime, Math.random() * 1.4, 0.11);
  };

  /**
   * @brief Explosion pyrotechnique realiste vecue : delai vitesse du son, onde grave, echo montagne & crepitements.
   * @param {number} gainScale Puissance [0.2..1.5].
   * @param {boolean} isFinale Bouquet lourd.
   * @param {{ delayMs?: number, crackle?: boolean }} [opts] Options acoustiques.
   */
  const playBurst = (gainScale = 0.9, isFinale = false, opts = {}) => {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac || !noiseBuf || ac.state !== 'running') return;
    const delaySec = Math.max(0, Math.min(0.65, (opts.delayMs ?? 190) / 1000));
    const t0 = ac.currentTime + delaySec;
    const vol = Math.min(1.4, Math.max(0.18, gainScale));

    // 1) Impact sub-grave physique
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isFinale ? 92 : 124, t0);
    osc.frequency.exponentialRampToValueAtTime(26, t0 + (isFinale ? 0.68 : 0.36));
    const subGain = ac.createGain();
    subGain.gain.setValueAtTime(0.001, t0);
    subGain.gain.linearRampToValueAtTime(0.28 * vol, t0 + 0.012);
    subGain.gain.exponentialRampToValueAtTime(0.001, t0 + (isFinale ? 0.72 : 0.42));
    osc.connect(subGain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + (isFinale ? 0.75 : 0.44));

    // 2) Detonation principale large bande
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isFinale ? 2800 : 2100, t0);
    filter.frequency.exponentialRampToValueAtTime(190, t0 + (isFinale ? 1.9 : 1.05));
    const nGain = ac.createGain();
    nGain.gain.setValueAtTime(0.001, t0);
    nGain.gain.linearRampToValueAtTime(0.19 * vol, t0 + 0.012);
    nGain.gain.exponentialRampToValueAtTime(0.0008, t0 + (isFinale ? 2.05 : 1.12));
    src.connect(filter).connect(nGain).connect(ac.destination);
    src.start(t0, Math.random() * 0.6, isFinale ? 2.1 : 1.2);

    // 3) Grondement d'echo en montagne (reverb naturelle de la vallee alpine)
    [0.24, 0.52].forEach((echoOff, idx) => {
      const es = ac.createBufferSource();
      es.buffer = noiseBuf;
      const ef = ac.createBiquadFilter();
      ef.type = 'lowpass';
      ef.frequency.value = 340 - idx * 90;
      const eg = ac.createGain();
      eg.gain.setValueAtTime(0.001, t0 + echoOff);
      eg.gain.linearRampToValueAtTime((0.068 / (idx + 1)) * vol, t0 + echoOff + 0.08);
      eg.gain.exponentialRampToValueAtTime(0.0006, t0 + echoOff + 1.25);
      es.connect(ef).connect(eg).connect(ac.destination);
      es.start(t0 + echoOff, Math.random(), 1.35);
    });

    // 4) Crepitements secs decales dans le ciel
    const crackleCount = opts.crackle ? (isFinale ? 20 : 14) : (isFinale ? 10 : 4);
    for (let i = 0; i < crackleCount; i += 1) {
      scheduleCrackleBurst(ac, t0 + 0.22 + Math.random() * (opts.crackle ? 1.1 : 0.72), vol * (0.48 + Math.random() * 0.52));
    }
  };

  /**
   * @brief Nappe grave chaleureuse au passage a minuit 2027.
   */
  const playChime = () => {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac || ac.state !== 'running') return;
    const now = ac.currentTime;
    [110.0, 164.81, 220.0, 329.63].forEach((freq, i) => {
      const osc = ac.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420 + i * 110, now);
      lp.frequency.exponentialRampToValueAtTime(160, now + 3.4);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0008, now);
      g.gain.linearRampToValueAtTime(0.028 / (i + 1), now + 0.45);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 3.5);
      osc.connect(lp).connect(g).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 3.6);
    });
  };

  /**
   * @brief Ton doux lors d'une interaction UI ou carte.
   */
  const playCardTone = () => {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac || ac.state !== 'running') return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(164.81, now + 0.28);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.34);
    osc.connect(gain).connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.36);
  };

  return {
    unlock,
    isEnabled: () => enabled,
    setEnabled(val) {
      enabled = Boolean(val);
      syncLakeGain();
    },
    toggle() {
      enabled = !enabled;
      if (enabled) unlock();
      syncLakeGain();
      return enabled;
    },
    playWaterPlop,
    playHeartbeat,
    playWhoosh,
    playBurst,
    playChime,
    playCardTone,
  };
}
