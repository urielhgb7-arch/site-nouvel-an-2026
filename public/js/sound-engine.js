/**
 * @file sound-engine.js
 * @brief Moteur audio procedural cinematographique Web Audio API (zero effet clochette ding-dong !) :
 *        - Battement grave feutre (55 Hz) + souffle d'air inverse pour les 3 dernieres secondes (03 -> 02 -> 01),
 *        - Nappe chaude grave analogique + scintillement de braises au passage a 2027,
 *        - Souffle de fusee et impact pyrotechnique sourd avec crepitement.
 */

/**
 * @brief Cree le moteur sonore cinematographique debloque au premier geste utilisateur.
 * @return {object} API audio.
 */
export function createSoundEngine() {
  let ctx = null;
  let noiseBuf = null;
  let enabled = true;

  const ensureContext = () => {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      const len = Math.floor(ctx.sampleRate * 2.0);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    } catch {
      // Audio indisponible sur ce peripherique.
      ctx = null;
    }
    return ctx;
  };

  const unlock = () => {
    const ac = ensureContext();
    if (ac && ac.state === 'suspended') {
      ac.resume().catch(() => {
        // Ignore tant qu'aucun geste utilisateur valide n'a eu lieu.
      });
    }
  };

  /**
   * @brief Battement cardiaque sub-grave + aspiration d'air pour les 3 dernieres secondes (3, 2, 1).
   * @param {number} secLeft Seconde restante (3, 2 ou 1).
   */
  const playHeartbeat = (secLeft = 3) => {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac || ac.state !== 'running') return;
    const now = ac.currentTime;
    const intensity = secLeft === 1 ? 1.25 : (secLeft === 2 ? 1.0 : 0.8);

    // Double impulsion grave feutree (comme un coeur / tambour lointain dans la montagne)
    [0, 0.19].forEach((offset, idx) => {
      const osc = ac.createOscillator();
      osc.type = 'sine';
      const baseFreq = idx === 0 ? 64 : 52;
      osc.frequency.setValueAtTime(baseFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.28);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime((idx === 0 ? 0.20 : 0.13) * intensity, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, now + offset + 0.34);
      osc.connect(g).connect(ac.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.36);
    });

    // Leger souffle montant sur la derniere seconde avant 00:00
    if (secLeft === 1 && noiseBuf) {
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      const filt = ac.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(240, now);
      filt.frequency.exponentialRampToValueAtTime(1150, now + 0.88);
      filt.Q.value = 2.4;
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.0008, now);
      ng.gain.exponentialRampToValueAtTime(0.075, now + 0.85);
      ng.gain.exponentialRampToValueAtTime(0.0008, now + 0.96);
      src.connect(filt).connect(ng).connect(ac.destination);
      src.start(now);
      src.stop(now + 0.98);
    }
  };

  /**
   * @brief Souffle d'une fusee qui s'eleve au-dessus du lac.
   */
  const playWhoosh = () => {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac || !noiseBuf || ac.state !== 'running') return;
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.exponentialRampToValueAtTime(1550, now + 0.44);
    filter.Q.value = 3.0;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.028, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.5);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(now);
    src.stop(now + 0.52);
  };

  /**
   * @brief Explosion pyrotechnique realiste (impact grave + crepitement chaud sur le lac).
   * @param {number} gainScale Puissance [0.2..1.4].
   * @param {boolean} isFinale Grondement ample.
   */
  const playBurst = (gainScale = 0.85, isFinale = false) => {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac || !noiseBuf || ac.state !== 'running') return;
    const now = ac.currentTime;
    const vol = Math.min(1.25, Math.max(0.15, gainScale));

    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isFinale ? 84 : 112, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + (isFinale ? 0.56 : 0.32));
    const subGain = ac.createGain();
    subGain.gain.setValueAtTime(0.18 * vol, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + (isFinale ? 0.62 : 0.36));
    osc.connect(subGain).connect(ac.destination);
    osc.start(now);
    osc.stop(now + (isFinale ? 0.65 : 0.38));

    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isFinale ? 1950 : 1450, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + (isFinale ? 1.55 : 0.88));
    const nGain = ac.createGain();
    nGain.gain.setValueAtTime(0.09 * vol, now);
    nGain.gain.exponentialRampToValueAtTime(0.0008, now + (isFinale ? 1.65 : 0.94));
    src.connect(filter).connect(nGain).connect(ac.destination);
    src.start(now);
    src.stop(now + (isFinale ? 1.7 : 0.98));
  };

  /**
   * @brief Nappe grave chaleureuse type violoncelle/analogique au passage a minuit (ZERO clochette !).
   */
  const playChime = () => {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac || ac.state !== 'running') return;
    const now = ac.currentTime;
    // Quinte grave chaude filtree (La2 110 Hz + Mi3 164.8 Hz + La3 220 Hz)
    [110.0, 164.81, 220.0].forEach((freq, i) => {
      const osc = ac.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(360 + i * 90, now);
      lp.frequency.exponentialRampToValueAtTime(160, now + 3.1);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0008, now);
      g.gain.linearRampToValueAtTime(0.032 / (i + 1), now + 0.45);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 3.2);
      osc.connect(lp).connect(g).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 3.3);
    });
  };

  /**
   * @brief Souffle feutre grave lors de la manipulation d'une Pierre d'Infini.
   */
  const playCardTone = () => {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac || ac.state !== 'running') return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(196.0, now);
    osc.frequency.exponentialRampToValueAtTime(146.83, now + 0.35);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.45);
    osc.connect(gain).connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.48);
  };

  return {
    unlock,
    isEnabled: () => enabled,
    setEnabled(val) {
      enabled = Boolean(val);
    },
    toggle() {
      enabled = !enabled;
      if (enabled) unlock();
      return enabled;
    },
    playHeartbeat,
    playWhoosh,
    playBurst,
    playChime,
    playCardTone,
  };
}
