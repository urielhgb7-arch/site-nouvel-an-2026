/**
 * @file audio-playlist.js
 * @brief Validation stricte du manifeste audio, lecteur double-platine (fondu croise + ducking 3s + bascule festive 2027)
 *        et menu compact accessible (clavier + mobile >= 44px, DOM pur) lie aux 7 vraies pistes M4A et aux lanternes du lac.
 */

export const SAFE_AUDIO_FILE_RE = /^[a-zA-Z0-9._ -]+\.(mp3|m4a|ogg)$/i;

const LOWER_TITLE_WORDS = new Set([
  'of', 'the', 'a', 'an', 'and', 'or', 'in', 'on', 'at', 'to', 'for',
  'de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'au', 'aux',
]);

export const CURATED_TRACK_META = Object.freeze({
  'la-nocturne': Object.freeze({ title: 'La Nocturne', artist: 'Tiakola & Theodora', mood: 'calm' }),
  'a-sky-full-of-stars': Object.freeze({ title: 'A Sky Full of Stars', artist: 'Coldplay', mood: 'stars' }),
  'happy-new-year': Object.freeze({ title: 'Happy New Year', artist: 'ABBA', mood: 'festive' }),
  'new-years-day': Object.freeze({ title: 'New Year’s Day', artist: 'U2', mood: 'midnight' }),
  'viva-la-vida': Object.freeze({ title: 'Viva La Vida', artist: 'Coldplay', mood: 'festive' }),
  unstoppable: Object.freeze({ title: 'Unstoppable', artist: 'Sia', mood: 'festive' }),
  'what-a-wonderful-world': Object.freeze({ title: 'What a Wonderful World', artist: 'Louis Armstrong', mood: 'calm' }),
  cameleon: Object.freeze({ title: 'Caméléon', artist: 'Tiakola', mood: 'calm' }),
});

export const DEFAULT_NEW_YEAR_TRACKS = Object.freeze([
  Object.freeze({ id: 'la-nocturne', file: 'la-nocturne.m4a', title: 'La Nocturne', artist: 'Tiakola & Theodora', mood: 'calm' }),
  Object.freeze({ id: 'a-sky-full-of-stars', file: 'a-sky-full-of-stars.m4a', title: 'A Sky Full of Stars', artist: 'Coldplay', mood: 'stars' }),
  Object.freeze({ id: 'happy-new-year', file: 'happy-new-year.m4a', title: 'Happy New Year', artist: 'ABBA', mood: 'festive' }),
  Object.freeze({ id: 'new-years-day', file: 'new-years-day.m4a', title: 'New Year’s Day', artist: 'U2', mood: 'midnight' }),
  Object.freeze({ id: 'viva-la-vida', file: 'viva-la-vida.m4a', title: 'Viva La Vida', artist: 'Coldplay', mood: 'festive' }),
  Object.freeze({ id: 'unstoppable', file: 'unstoppable.m4a', title: 'Unstoppable', artist: 'Sia', mood: 'festive' }),
  Object.freeze({ id: 'what-a-wonderful-world', file: 'what-a-wonderful-world.m4a', title: 'What a Wonderful World', artist: 'Louis Armstrong', mood: 'calm' }),
  Object.freeze({ id: 'cameleon', file: 'cameleon.m4a', title: 'Caméléon', artist: 'Tiakola', mood: 'calm' }),
]);

/**
 * @brief Verifie qu'un nom de fichier audio est strictement sur (zero traversee de chemin ni caractere special).
 * @param {unknown} name Nom brut a verifier.
 * @return {boolean} True si le nom est autorise.
 */
export function isSafeAudioFile(name) {
  if (typeof name !== 'string' || name.length === 0 || name.length > 160) return false;
  if (name.startsWith('.') || name.includes('..') || name.includes('/') || name.includes('\\')) {
    return false;
  }
  return SAFE_AUDIO_FILE_RE.test(name);
}

/**
 * @brief Normalise un nom de fichier en identifiant canonique kebab-case.
 * @param {string} fileOrId Nom ou identifiant.
 * @return {string} Identifiant kebab-case.
 */
export function normalizeTrackStem(fileOrId) {
  return String(fileOrId || '')
    .replace(/\.(mp3|m4a|ogg)$/i, '')
    .replace(/^\d{1,3}\s*[-_.]\s+/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * @brief Formate un nom de fichier audio en titre lisible (avec metadonnees curateurs si connues).
 * @param {string} fileName Nom du fichier (ex. all-the-stars.m4a).
 * @return {string} Titre formate.
 */
export function formatTrackTitle(fileName) {
  const stem = normalizeTrackStem(fileName);
  if (stem && CURATED_TRACK_META[stem]) {
    return CURATED_TRACK_META[stem].title;
  }
  const base = String(fileName || '')
    .replace(/\.(mp3|m4a|ogg)$/i, '')
    .replace(/^\d{1,3}\s*[-_.]\s+/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base) return 'Mélodie de Minuit';
  const words = base.split(' ');
  return words
    .map((word, idx) => {
      const lower = word.toLowerCase();
      if (idx > 0 && idx < words.length - 1 && LOWER_TITLE_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

/**
 * @brief Valide et assainit les donnees brutes de public/audio/manifest.json.
 * @param {unknown} data Objet JSON brut.
 * @return {{ files: Set<string>, playlist: Array<{ id: string, file: string, title: string, artist: string }> }} Manifeste assaini.
 */
export function parseAudioManifest(data) {
  const raw = /** @type {any} */ (data);
  const rawFiles = Array.isArray(raw?.files) ? raw.files : [];
  const files = new Set(rawFiles.filter((f) => isSafeAudioFile(f)));
  const rawPlaylist = Array.isArray(raw?.playlist) ? raw.playlist : [];
  const seenStems = new Set();
  const playlist = [];

  for (const entry of rawPlaylist) {
    const file = entry && typeof entry.file === 'string' ? entry.file : '';
    if (!isSafeAudioFile(file)) continue;
    const stem = normalizeTrackStem(file);
    if (!stem || seenStems.has(stem)) continue;
    seenStems.add(stem);
    files.add(file);
    const meta = CURATED_TRACK_META[stem];
    const title = typeof entry.title === 'string' ? entry.title.trim().slice(0, 80) : '';
    const artist = typeof entry.artist === 'string' ? entry.artist.trim().slice(0, 80) : (meta?.artist || '');
    playlist.push({
      id: stem,
      file,
      title: title || meta?.title || formatTrackTitle(file),
      artist,
    });
  }
  return { files, playlist };
}

/**
 * @brief Cree le controleur musical lazy-load avec fondu croise, ducking automatique 3s et liaison lanternes.
 * @param {{
 *   baseVolume?: number,
 *   duckVolume?: number,
 *   onTrackChange?: (info: { index: number, track: { id: string, file: string, title: string, artist?: string }, playing: boolean }) => void
 * }} [options] Options du lecteur.
 * @return {object} API de controle de la playlist.
 */
export function createNewYearPlaylistController(options = {}) {
  const baseVol = typeof options.baseVolume === 'number' ? options.baseVolume : 0.42;
  const duckVol = typeof options.duckVolume === 'number' ? options.duckVolume : 0.09;

  let manifestLoaded = false;
  let manifestPromise = null;
  let playlist = [];
  let currentIndex = 0;
  let muted = false;
  let ducked = false;
  let started = false;
  let activeAudio = null;
  let fadingOutAudio = null;
  let fadeTimer = 0;
  let playToken = 0;

  const targetGain = () => (muted ? 0 : (ducked ? duckVol : baseVol));

  /**
   * @brief Charge manifest.json uniquement a la demande (au premier geste utilisateur).
   * @return {Promise<Array<{ id: string, file: string, title: string, artist: string }>>} Liste des pistes.
   */
  async function ensureManifest() {
    if (manifestLoaded) return playlist;
    if (manifestPromise) return manifestPromise;
    manifestPromise = (async () => {
      try {
        const res = await fetch('/audio/manifest.json', { cache: 'no-store', credentials: 'omit' });
        const parsed = res.ok ? parseAudioManifest(await res.json()) : parseAudioManifest(null);
        playlist = parsed.playlist;
      } catch {
        // Repli silencieux sans erreur console si hors-ligne ou manifeste absent.
        playlist = [];
      }
      manifestLoaded = true;
      return playlist;
    })();
    return manifestPromise;
  }

  function clearFadeTimer() {
    if (fadeTimer) {
      globalThis.clearInterval(fadeTimer);
      fadeTimer = 0;
    }
  }

  function stopFadingDeck() {
    if (fadingOutAudio) {
      try {
        fadingOutAudio.onended = null;
        fadingOutAudio.pause();
      } catch {
        // Deck secondaire deja relache.
      }
      fadingOutAudio = null;
    }
  }

  /**
   * @brief Anime un fondu fluide sur la piste active (et l'extinction eventuelle de la piste sortante).
   * @param {number} durationMs Duree du fondu en ms.
   */
  function rampVolumes(durationMs = 650) {
    clearFadeTimer();
    const goal = targetGain();
    const inStart = activeAudio ? activeAudio.volume : 0;
    const outStart = fadingOutAudio ? fadingOutAudio.volume : 0;
    const t0 = performance.now();

    fadeTimer = globalThis.setInterval(() => {
      const u = Math.min(1, (performance.now() - t0) / Math.max(80, durationMs));
      if (activeAudio) {
        activeAudio.volume = Number(Math.max(0, Math.min(1, inStart + (goal - inStart) * u)).toFixed(3));
      }
      if (fadingOutAudio) {
        fadingOutAudio.volume = Number(Math.max(0, outStart * (1 - u)).toFixed(3));
      }
      if (u >= 1) {
        clearFadeTimer();
        stopFadingDeck();
        if (muted && activeAudio) {
          try {
            activeAudio.pause();
          } catch {
            // Pause ignoree si element non pret.
          }
        }
      }
    }, 40);
  }

  /**
   * @brief Selectionne et lit une piste par son index avec fondu croise propre.
   * @param {number} index Index dans la playlist.
   * @param {{ crossfadeMs?: number }} [playOpts] Options de transition.
   * @return {Promise<boolean>} True si la lecture a demarre.
   */
  async function playIndex(index, playOpts = {}) {
    const token = ++playToken;
    const list = await ensureManifest();
    if (token !== playToken || list.length === 0 || typeof Audio !== 'function') return false;

    const normIdx = ((index % list.length) + list.length) % list.length;
    const track = list[normIdx];
    if (!isSafeAudioFile(track.file)) return false;

    stopFadingDeck();
    if (activeAudio) {
      activeAudio.onended = null;
      fadingOutAudio = activeAudio;
    }

    const nextAudio = new Audio();
    nextAudio.preload = 'auto';
    nextAudio.src = `/audio/${encodeURIComponent(track.file)}`;
    nextAudio.volume = 0;
    activeAudio = nextAudio;
    currentIndex = normIdx;
    started = true;

    nextAudio.onended = () => {
      if (token === playToken && !muted) {
        playIndex(currentIndex + 1, { crossfadeMs: 750 }).catch(() => {
          // Fin de piste ignoree si lecture interrompue.
        });
      }
    };

    if (muted) {
      stopFadingDeck();
      options.onTrackChange?.({ index: currentIndex, track, playing: false });
      return false;
    }

    try {
      await nextAudio.play();
      if (token !== playToken) {
        nextAudio.pause();
        return false;
      }
      rampVolumes(playOpts.crossfadeMs ?? 700);
      options.onTrackChange?.({ index: currentIndex, track, playing: true });
      return true;
    } catch {
      // Autoplay bloque tant qu'un geste direct n'a pas eu lieu.
      stopFadingDeck();
      return false;
    }
  }

  /**
   * @brief Demarre la lecture au premier geste utilisateur sans bloquer le chargement initial.
   * @return {Promise<boolean>} True si actif.
   */
  async function unlockAndStart() {
    if (muted) return false;
    if (started && activeAudio) {
      if (activeAudio.paused) {
        try {
          await activeAudio.play();
          rampVolumes(450);
          return true;
        } catch {
          return false;
        }
      }
      return true;
    }
    return playIndex(currentIndex, { crossfadeMs: 800 });
  }

  /**
   * @brief Active ou coupe le son globalement.
   * @param {boolean} isEnabled True pour son actif, false pour muet.
   */
  function setEnabled(isEnabled) {
    muted = !isEnabled;
    if (muted) {
      rampVolumes(240);
      const track = playlist[currentIndex] || null;
      if (track) options.onTrackChange?.({ index: currentIndex, track, playing: false });
    } else if (started) {
      unlockAndStart().catch(() => {
        // Reprise differee au prochain clic.
      });
    }
  }

  /**
   * @brief Applique ou retire le ducking musical pendant les 3 dernieres secondes (03 -> 02 -> 01).
   * @param {boolean} shouldDuck True pour baisser la musique en arriere-plan.
   */
  function setDucking(shouldDuck) {
    ducked = Boolean(shouldDuck);
    if (activeAudio && !muted) {
      rampVolumes(shouldDuck ? 320 : 850);
    }
  }

  /**
   * @brief Bascule en douceur vers le morceau festif au passage a 2027 (si le son n'est pas coupe).
   * @return {Promise<boolean>} True si la transition festive a eu lieu.
   */
  async function transitionToFestive2027() {
    ducked = false;
    if (muted) return false;
    const list = await ensureManifest();
    if (list.length === 0) return false;
    const festiveIdx = list.findIndex((t) =>
      t.id.includes('adventure-of-a-lifetime')
      || t.id.includes('sante')
      || t.id.includes('happy-new-year')
      || t.id.includes('celebration'),
    );
    const targetIdx = festiveIdx >= 0 ? festiveIdx : ((currentIndex + 1) % list.length);
    if (started && activeAudio && !activeAudio.paused && targetIdx === currentIndex) {
      rampVolumes(750);
      return true;
    }
    return playIndex(targetIdx, { crossfadeMs: 950 });
  }

  return {
    ensureManifest,
    unlockAndStart,
    playIndex,
    nextTrack: () => playIndex(currentIndex + 1, { crossfadeMs: 700 }),
    setEnabled,
    setDucking,
    transitionToFestive2027,
    getPlaylist: () => [...playlist],
    getCurrentIndex: () => currentIndex,
    getCurrentTrack: () => playlist[currentIndex] || null,
    isMuted: () => muted,
    destroy() {
      playToken += 1;
      clearFadeTimer();
      stopFadingDeck();
      if (activeAudio) {
        try {
          activeAudio.onended = null;
          activeAudio.pause();
        } catch {
          // Nettoyage silencieux.
        }
        activeAudio = null;
      }
    },
  };
}

/**
 * @brief Construit le menu compact accessible de selection de piste (DOM pur sans injection HTML, cibles >= 44px).
 * @param {{
 *   toggleBtn: HTMLElement|null,
 *   popover: HTMLElement|null,
 *   trackListEl: HTMLElement|null,
 *   nextBtn: HTMLElement|null,
 *   toastEl: HTMLElement|null,
 *   onSelectTrack: (idx: number) => void,
 *   onNextTrack: () => void
 * }} dom Elements DOM du menu musical.
 * @return {{ renderTracks: (tracks: Array<{ title: string, artist?: string }>, activeIdx: number) => void, showToast: (title: string, artist?: string) => void, setActiveIndex: (idx: number) => void, closeMenu: () => void }}
 */
export function createPlaylistMenuUi(dom) {
  let toastTimer = 0;

  function closeMenu() {
    if (!dom.popover || !dom.toggleBtn) return;
    dom.popover.hidden = true;
    dom.toggleBtn.setAttribute('aria-expanded', 'false');
  }

  function setActiveIndex(activeIdx) {
    if (!dom.trackListEl) return;
    const buttons = dom.trackListEl.querySelectorAll('[data-track-idx]');
    buttons.forEach((btn) => {
      const isCurrent = Number(btn.getAttribute('data-track-idx')) === activeIdx;
      btn.setAttribute('aria-checked', String(isCurrent));
      btn.classList.toggle('is-active', isCurrent);
    });
  }

  function renderTracks(tracks, activeIdx = 0) {
    if (!dom.trackListEl) return;
    dom.trackListEl.replaceChildren();
    tracks.forEach((track, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'playlist-track-btn';
      btn.setAttribute('role', 'menuitemradio');
      btn.setAttribute('data-track-idx', String(idx));
      btn.setAttribute('aria-checked', String(idx === activeIdx));
      if (idx === activeIdx) btn.classList.add('is-active');

      const dot = document.createElement('span');
      dot.className = 'playlist-lantern-dot';
      dot.setAttribute('aria-hidden', 'true');

      const metaBox = document.createElement('span');
      metaBox.className = 'playlist-track-meta';

      const lbl = document.createElement('span');
      lbl.className = 'playlist-track-label';
      lbl.textContent = track.title;
      metaBox.appendChild(lbl);

      if (track.artist) {
        const art = document.createElement('span');
        art.className = 'playlist-track-artist';
        art.textContent = track.artist;
        metaBox.appendChild(art);
      }

      btn.append(dot, metaBox);
      btn.addEventListener('click', () => {
        dom.onSelectTrack(idx);
        closeMenu();
      });
      dom.trackListEl.appendChild(btn);
    });
  }

  function showToast(title, artist = '') {
    if (!dom.toastEl || !title) return;
    dom.toastEl.textContent = artist ? `♪ ${title} · ${artist}` : `♪ ${title}`;
    dom.toastEl.hidden = false;
    dom.toastEl.classList.add('is-visible');
    globalThis.clearTimeout(toastTimer);
    toastTimer = globalThis.setTimeout(() => {
      dom.toastEl?.classList.remove('is-visible');
    }, 3400);
  }

  dom.toggleBtn?.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (!dom.popover) return;
    const willOpen = dom.popover.hidden;
    dom.popover.hidden = !willOpen;
    dom.toggleBtn?.setAttribute('aria-expanded', String(willOpen));
    if (willOpen) {
      const first = dom.popover.querySelector('button');
      first?.focus();
    }
  });

  dom.nextBtn?.addEventListener('click', () => {
    dom.onNextTrack();
  });

  dom.popover?.addEventListener('keydown', (ev) => {
    const items = Array.from(dom.popover?.querySelectorAll('button') || []);
    const pos = items.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
    if (ev.key === 'Escape') {
      ev.preventDefault();
      closeMenu();
      dom.toggleBtn?.focus();
    } else if (ev.key === 'ArrowDown' && items.length > 0) {
      ev.preventDefault();
      items[(pos + 1) % items.length]?.focus();
    } else if (ev.key === 'ArrowUp' && items.length > 0) {
      ev.preventDefault();
      items[(pos - 1 + items.length) % items.length]?.focus();
    }
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('click', (ev) => {
      if (!dom.popover || dom.popover.hidden) return;
      const target = /** @type {Node} */ (ev.target);
      if (!dom.popover.contains(target) && !dom.toggleBtn?.contains(target)) {
        closeMenu();
      }
    });
  }

  return { renderTracks, showToast, setActiveIndex, closeMenu };
}
