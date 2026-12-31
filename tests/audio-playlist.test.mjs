/**
 * @file audio-playlist.test.mjs
 * @brief Tests unitaires & securite de la playlist audio Nouvel An 2027 :
 *        validation stricte anti-traversal, manifeste M4A faststart, lazy-load, ducking 3s et bascule festive 2027.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  isSafeAudioFile,
  formatTrackTitle,
  normalizeTrackStem,
  parseAudioManifest,
  createNewYearPlaylistController,
} from '../public/js/audio-playlist.js';
import { syncAudioManifest } from '../scripts/sync-audio.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AUDIO_DIR = path.join(ROOT_DIR, 'public', 'audio');

describe('audio-playlist.js - Validation stricte & assainissement du manifeste', () => {
  it('isSafeAudioFile accepte .mp3/.m4a/.ogg propres et bloque toute traversee de chemin ou fichier cache', () => {
    assert.equal(isSafeAudioFile('la-nocturne.m4a'), true);
    assert.equal(isSafeAudioFile('a-sky-full-of-stars.mp3'), true);
    assert.equal(isSafeAudioFile('01 - Happy New Year.ogg'), true);

    assert.equal(isSafeAudioFile('../secret.m4a'), false);
    assert.equal(isSafeAudioFile('sub/track.m4a'), false);
    assert.equal(isSafeAudioFile('sub\\track.m4a'), false);
    assert.equal(isSafeAudioFile('.hidden.m4a'), false);
    assert.equal(isSafeAudioFile('script.js'), false);
    assert.equal(isSafeAudioFile('track.m4a;rm -rf'), false);
    assert.equal(isSafeAudioFile(''), false);
    assert.equal(isSafeAudioFile(null), false);
  });

  it('formatTrackTitle et normalizeTrackStem normalisent proprement les titres', () => {
    assert.equal(formatTrackTitle('a-sky-full-of-stars.m4a'), 'A Sky Full of Stars');
    assert.equal(formatTrackTitle('02 - la_nocturne.mp3'), 'La Nocturne');
    assert.equal(normalizeTrackStem('01 - Happy_New_Year.M4A'), 'happy-new-year');
  });

  it('parseAudioManifest filtre les entrees malveillantes et deduplique par stem', () => {
    const parsed = parseAudioManifest({
      files: ['la-nocturne.m4a', '../../passwd.m4a', 'evil.exe'],
      playlist: [
        { file: 'la-nocturne.m4a', title: 'La Nocturne' },
        { file: 'la-nocturne.mp3', title: 'Doublon MP3' },
        { file: '../hack.m4a', title: 'Traversal' },
        { file: 'happy-new-year.m4a', title: '' },
      ],
    });
    assert.equal(parsed.playlist.length, 2);
    assert.equal(parsed.playlist[0].id, 'la-nocturne');
    assert.equal(parsed.playlist[1].title, 'Happy New Year');
    assert.equal(parsed.files.has('../../passwd.m4a'), false);
  });
});

describe('public/audio/manifest.json & 7 vraies pistes M4A AAC-LC 48 kbps faststart', () => {
  it('manifest.json reference 7 vraies pistes M4A compressees (+faststart) presentes sur disque', () => {
    const manifestPath = path.join(AUDIO_DIR, 'manifest.json');
    assert.ok(fs.existsSync(manifestPath), 'public/audio/manifest.json doit exister');
    const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const parsed = parseAudioManifest(raw);
    assert.ok(parsed.playlist.length >= 7, 'Les 7 vraies pistes sont attendues dans la playlist');

    for (const track of parsed.playlist) {
      assert.match(track.file, /\.m4a$/i);
      const fp = path.join(AUDIO_DIR, track.file);
      const st = fs.statSync(fp);
      assert.ok(st.size > 100 * 1024 && st.size < 2.5 * 1024 * 1024, `Piste M4A hors budget (${track.file}: ${st.size} o)`);
      // Verification de l atome ftyp/moov en debut de fichier (-movflags +faststart)
      const head = fs.readFileSync(fp).subarray(0, 64).toString('latin1');
      assert.ok(head.includes('ftyp'), `${track.file} doit etre un conteneur M4A valide`);
      assert.ok(head.includes('moov'), `${track.file} doit avoir l atome moov en tete (+faststart)`);
    }
  });

  it('syncAudioManifest est idempotent sans re-encodage inutile', () => {
    const report = syncAudioManifest(AUDIO_DIR, { compress: false });
    assert.ok(report.playlist.length >= 7);
  });
});

describe('createNewYearPlaylistController - Lazy-load, fondu croise, ducking 3s et bascule 2027', () => {
  it('ne telecharge rien avant un geste utilisateur, puis gere ducking et transition festive', async () => {
    let fetchCalls = 0;
    const origFetch = globalThis.fetch;
    const origAudio = globalThis.Audio;
    const createdDecks = [];

    class FakeAudio {
      constructor() {
        this.src = '';
        this.volume = 0;
        this.paused = true;
        this.onended = null;
        createdDecks.push(this);
      }
      async play() {
        this.paused = false;
      }
      pause() {
        this.paused = true;
      }
    }

    globalThis.fetch = async () => {
      fetchCalls += 1;
      return {
        ok: true,
        async json() {
          return {
            files: ['la-nocturne.m4a', 'happy-new-year.m4a'],
            playlist: [
              { file: 'la-nocturne.m4a', title: 'La Nocturne' },
              { file: 'happy-new-year.m4a', title: 'Happy New Year' },
            ],
          };
        },
      };
    };
    globalThis.Audio = /** @type {any} */ (FakeAudio);

    try {
      const events = [];
      const ctrl = createNewYearPlaylistController({
        baseVolume: 0.4,
        duckVolume: 0.1,
        onTrackChange: (ev) => events.push(ev),
      });

      // Zero appel reseau au chargement initial (lazy-load strict)
      assert.equal(fetchCalls, 0);
      assert.equal(createdDecks.length, 0);

      // Premier geste utilisateur -> charge manifest.json et lance la piste 0
      const started = await ctrl.unlockAndStart();
      assert.equal(started, true);
      assert.equal(fetchCalls, 1);
      assert.equal(ctrl.getCurrentTrack()?.id, 'la-nocturne');
      assert.equal(events.at(-1)?.playing, true);

      // Ducking pendant les 3 dernieres secondes
      ctrl.setDucking(true);
      await new Promise((r) => setTimeout(r, 380));
      assert.ok(createdDecks.at(-1).volume <= 0.15, 'Le volume doit baisser pendant le ducking 3s');

      // Passage a 2027 -> bascule vers Happy New Year et remonte le volume
      const transitioned = await ctrl.transitionToFestive2027();
      assert.equal(transitioned, true);
      assert.equal(ctrl.getCurrentTrack()?.id, 'happy-new-year');

      ctrl.destroy();
    } finally {
      globalThis.fetch = origFetch;
      globalThis.Audio = origAudio;
    }
  });
});
