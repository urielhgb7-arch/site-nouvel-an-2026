/**
 * @file sound-engine.js
 * @brief Synthetiseur Web Audio API leger (zero fichier audio externe) pour les feux d'artifice :
 *        montee sifflante, souffle sourd + crepitement d'explosion et carillon cristallin de minuit.
 */

/**
 * @brief Cree un moteur audio procedural debloque au premier geste utilisateur.
 * @return {{unlock: () => void, isEnabled: () => boolean, setEnabled: (v: boolean) => void, toggle: () => boolean, playWhoosh: () => void, playBurst: (gainScale?: number, isFinale?: boolean) => void, playChime: () => void, playCardTone: () => void}} API audio.
 */
export function createSoundEngine() {
  let ctx = null;
  let noiseBuf = null;
  let enabled = true;

  /**
   * @brief Initialise AudioContext et pre-genere un buffer de bruit blanc de 1.8 seconde.
   */
  const ensureContext = () => {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      const len = Math.floor(ctx.sampleRate * 1.8);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    } catch {
      // Audio non disponible ou bloque par l'environnement navigateur.
      ctx = null;
    }
    return ctx;
  };

  /**
   * @brief Debloque la lecture Web Audio apres une interaction utilisateur.
   */
  const unlock = () => {
    const ac = ensureContext();
    if (ac && ac.state === 'suspended') {
      ac.resume().catch(() => {
        // Reprise audio refusee silencieusement tant que le navigateur bloque.
      });
    }
  };

  /**
   * @brief Joue le souffle discret d'une fusee qui s'eleve dans la nuit.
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
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(1900, now + 0.42);
    filter.Q.value = 3.2;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.48);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(now);
    src.stop(now + 0.5);
  };

  /**
   * @brief Joue une explosion de feu d'artifice (impact grave feutre + crepitement d'etincelles).
   * @param {number} gainScale Facteur d'intensite [0.2..1.3].
   * @param {boolean} isFinale Ajoute un grondement ample pour le bouquet final.
   */
  const playBurst = (gainScale = 0.85, isFinale = false) => {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac || !noiseBuf || ac.state !== 'running') return;
    const now = ac.currentTime;
    const vol = Math.min(1.2, Math.max(0.15, gainScale));

    // Impact grave feutre (thump)
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isFinale ? 92 : 124, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + (isFinale ? 0.52 : 0.30));
    const subGain = ac.createGain();
    subGain.gain.setValueAtTime(0.16 * vol, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + (isFinale ? 0.58 : 0.34));
    osc.connect(subGain).connect(ac.destination);
    osc.start(now);
    osc.stop(now + (isFinale ? 0.62 : 0.36));

    // Souffle + scintillement d'etincelles
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isFinale ? 2200 : 1650, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + (isFinale ? 1.45 : 0.85));
    const nGain = ac.createGain();
    nGain.gain.setValueAtTime(0.095 * vol, now);
    nGain.gain.exponentialRampToValueAtTime(0.0008, now + (isFinale ? 1.55 : 0.92));
    src.connect(filter).connect(nGain).connect(ac.destination);
    src.start(now);
    src.stop(now + (isFinale ? 1.6 : 0.95));
  };

  /**
   * @brief Joue un accord cristallin doux au passage a minuit (2026 -> 2027).
   */
  const playChime = () => {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac || ac.state !== 'running') return;
    const now = ac.currentTime;
    const freqs = [523.25, 659.25, 783.99, 1046.5];
    freqs.forEach((f, idx) => {
      const osc = ac.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      const gain = ac.createGain();
      gain.gain.setValueAtTime(0.0008, now + idx * 0.06);
      gain.gain.linearRampToValueAtTime(0.045, now + idx * 0.06 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 2.4 + idx * 0.15);
      osc.connect(gain).connect(ac.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + 2.7 + idx * 0.15);
    });
  };

  /**
   * @brief Joue une note legere lors de l'ouverture d'une carte de voeux.
   */
  const playCardTone = () => {
    if (!enabled) return;
    const ac = ensureContext();
    if (!ac || ac.state !== 'running') return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(698.46, now);
    osc.frequency.exponentialRampToValueAtTime(880.0, now + 0.14);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.032, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.55);
    osc.connect(gain).connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.58);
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
    playWhoosh,
    playBurst,
    playChime,
    playCardTone,
  };
}
