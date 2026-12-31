#!/usr/bin/env node
/**
 * @file sync-audio.mjs
 * @brief Compresse les pistes de public/audio/ avec ffmpeg en M4A AAC-LC 48 kbps mono 44.1 kHz
 *        (-movflags +faststart), peut initialiser les 5 pistes instrumentales par defaut si le dossier
 *        est vide (--seed-defaults) et genere public/audio/manifest.json avec validation stricte.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CURATED_TRACK_META,
  formatTrackTitle,
  isSafeAudioFile,
  normalizeTrackStem,
} from '../public/js/audio-playlist.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_AUDIO_DIR = path.join(ROOT_DIR, 'public', 'audio');
const AUDIO_EXT_RE = /\.(mp3|m4a|ogg)$/i;

const PREFERRED_ORDER = [
  'all-the-stars',
  'runaway',
  'counting-stars',
  'what-a-wonderful-world',
  'sante',
  'adventure-of-a-lifetime',
  'blinding-lights',
  'la-nocturne',
  'a-sky-full-of-stars',
  'happy-new-year',
  'celebration',
  'auld-lang-syne',
];

/**
 * @brief Compresse un fichier audio source en M4A AAC-LC 48 kbps mono 44.1 kHz faststart via ffmpeg.
 * @param {string} inputPath Chemin absolu du fichier source.
 * @param {string} outputPath Chemin absolu du fichier .m4a cible.
 */
export function compressToFaststartM4a(inputPath, outputPath) {
  const tmpOut = `${outputPath}.tmp.m4a`;
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel', 'error',
      '-i', inputPath,
      '-vn',
      '-ac', '1',
      '-ar', '44100',
      '-c:a', 'aac',
      '-b:a', '48k',
      '-movflags', '+faststart',
      tmpOut,
    ],
    { stdio: 'pipe' },
  );
  fs.renameSync(tmpOut, outputPath);
}

/**
 * @brief Genere un court buffer WAV PCM 16-bit mono 44.1 kHz polyphonique doux pour initialiser une piste si absente.
 * @param {Array<{ notes: number[], dur: number }>} chords Progression harmonique.
 * @return {Buffer} Contenu binaire WAV complet.
 */
function synthesizeAmbientWavBuffer(chords) {
  const sr = 44100;
  const totalSec = chords.reduce((acc, c) => acc + c.dur, 0);
  const totalSamples = Math.floor(totalSec * sr);
  const pcm = new Int16Array(totalSamples);

  let cursor = 0;
  for (const chord of chords) {
    const len = Math.min(totalSamples - cursor, Math.floor(chord.dur * sr));
    for (let i = 0; i < len; i += 1) {
      const t = i / sr;
      const u = i / Math.max(1, len);
      const env = Math.sin(Math.min(1, u * 5) * Math.PI * 0.5) * Math.pow(1 - u * 0.72, 1.35);
      let sample = 0;
      for (let n = 0; n < chord.notes.length; n += 1) {
        const f = chord.notes[n];
        const vibrato = 1 + Math.sin(t * 4.2 + n) * 0.0018;
        sample += Math.sin(2 * Math.PI * f * vibrato * t) * (0.42 / chord.notes.length);
        sample += Math.sin(2 * Math.PI * f * 2 * t) * (0.11 / chord.notes.length) * Math.exp(-t * 1.6);
      }
      const globalFade = Math.min(1, (cursor + i) / (sr * 0.35), (totalSamples - (cursor + i)) / (sr * 0.6));
      pcm[cursor + i] = Math.max(-32767, Math.min(32767, Math.round(sample * env * globalFade * 24000)));
    }
    cursor += len;
  }

  const header = Buffer.alloc(44);
  const dataSize = pcm.byteLength;
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sr, 24);
  header.writeUInt32LE(sr * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, Buffer.from(pcm.buffer)]);
}

/**
 * @brief Initialise les 5 pistes M4A 48 kbps faststart du Nouvel An si aucune piste correspondante n'est presente.
 * @param {string} [audioDir] Dossier audio cible.
 */
export function seedDefaultM4aTracksIfMissing(audioDir = DEFAULT_AUDIO_DIR) {
  fs.mkdirSync(audioDir, { recursive: true });
  const existingStems = new Set(
    fs.readdirSync(audioDir)
      .filter((f) => AUDIO_EXT_RE.test(f) && isSafeAudioFile(f))
      .map((f) => normalizeTrackStem(f)),
  );

  const scores = [
    {
      stem: 'la-nocturne',
      chords: [
        { notes: [220.0, 261.63, 329.63, 440.0], dur: 2.8 },
        { notes: [174.61, 261.63, 349.23, 523.25], dur: 2.8 },
        { notes: [196.0, 293.66, 392.0, 493.88], dur: 2.8 },
        { notes: [220.0, 329.63, 440.0, 659.25], dur: 3.4 },
      ],
    },
    {
      stem: 'a-sky-full-of-stars',
      chords: [
        { notes: [233.08, 349.23, 466.16, 587.33], dur: 2.4 },
        { notes: [261.63, 392.0, 523.25, 659.25], dur: 2.4 },
        { notes: [293.66, 440.0, 587.33, 698.46], dur: 2.4 },
        { notes: [349.23, 523.25, 698.46, 880.0], dur: 3.0 },
      ],
    },
    {
      stem: 'happy-new-year',
      chords: [
        { notes: [261.63, 329.63, 392.0, 523.25], dur: 2.2 },
        { notes: [293.66, 369.99, 440.0, 587.33], dur: 2.2 },
        { notes: [329.63, 392.0, 493.88, 659.25], dur: 2.2 },
        { notes: [261.63, 392.0, 523.25, 783.99], dur: 3.2 },
      ],
    },
    {
      stem: 'celebration',
      chords: [
        { notes: [293.66, 440.0, 554.37, 739.99], dur: 1.9 },
        { notes: [329.63, 493.88, 659.25, 830.61], dur: 1.9 },
        { notes: [369.99, 554.37, 739.99, 880.0], dur: 1.9 },
        { notes: [440.0, 554.37, 659.25, 880.0], dur: 2.8 },
      ],
    },
    {
      stem: 'auld-lang-syne',
      chords: [
        { notes: [196.0, 261.63, 329.63, 523.25], dur: 2.6 },
        { notes: [261.63, 329.63, 440.0, 659.25], dur: 2.6 },
        { notes: [220.0, 349.23, 440.0, 587.33], dur: 2.6 },
        { notes: [196.0, 329.63, 392.0, 523.25], dur: 3.4 },
      ],
    },
  ];

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ny2027-wav-'));
  try {
    for (const item of scores) {
      if (existingStems.has(item.stem)) continue;
      const wavPath = path.join(tmpDir, `${item.stem}.wav`);
      const m4aPath = path.join(audioDir, `${item.stem}.m4a`);
      fs.writeFileSync(wavPath, synthesizeAmbientWavBuffer(item.chords));
      compressToFaststartM4a(wavPath, m4aPath);
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

/**
 * @brief Scanne un dossier audio, compresse optionnellement les .mp3/.ogg en .m4a 48kbps et ecrit manifest.json.
 * @param {string} [audioDir] Dossier audio cible.
 * @param {{ compress?: boolean }} [opts] Options de compression ffmpeg.
 * @return {{ files: string[], playlist: Array<{ id: string, file: string, title: string }>, manifestPath: string, skipped: string[] }}
 */
export function syncAudioManifest(audioDir = DEFAULT_AUDIO_DIR, opts = {}) {
  const resolvedDir = path.resolve(audioDir);
  fs.mkdirSync(resolvedDir, { recursive: true });

  let entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
  const skipped = [];

  if (opts.compress) {
    for (const entry of entries) {
      if (!entry.isFile() || !/\.(mp3|ogg)$/i.test(entry.name)) continue;
      const srcPath = path.resolve(resolvedDir, entry.name);
      if (!srcPath.startsWith(resolvedDir + path.sep) || !isSafeAudioFile(entry.name)) {
        skipped.push(entry.name);
        continue;
      }
      const outName = entry.name.replace(/\.(mp3|ogg)$/i, '.m4a');
      const outPath = path.join(resolvedDir, outName);
      compressToFaststartM4a(srcPath, outPath);
    }
    entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
  }

  const files = [];
  for (const entry of entries) {
    if (!entry.isFile() || !AUDIO_EXT_RE.test(entry.name)) continue;
    const targetPath = path.resolve(resolvedDir, entry.name);
    if (!targetPath.startsWith(resolvedDir + path.sep) || !isSafeAudioFile(entry.name)) {
      if (!skipped.includes(entry.name)) skipped.push(entry.name);
      continue;
    }
    files.push(entry.name);
  }

  files.sort((a, b) => a.localeCompare(b, 'en'));

  // Privilegie la version .m4a compressee lorsqu'un .mp3 et un .m4a partagent le meme stem
  const chosenByStem = new Map();
  for (const file of files) {
    const stem = normalizeTrackStem(file);
    if (!stem) continue;
    const prev = chosenByStem.get(stem);
    if (!prev || /\.m4a$/i.test(file)) {
      chosenByStem.set(stem, file);
    }
  }

  const stems = Array.from(chosenByStem.keys()).sort((a, b) => {
    const ia = PREFERRED_ORDER.indexOf(a);
    const ib = PREFERRED_ORDER.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b, 'en');
  });

  const playlist = stems.map((stem) => {
    const file = chosenByStem.get(stem);
    const meta = CURATED_TRACK_META[stem];
    return {
      id: stem,
      file,
      title: meta?.title || formatTrackTitle(file),
      artist: meta?.artist || '',
    };
  });

  const manifestPath = path.join(resolvedDir, 'manifest.json');
  fs.writeFileSync(manifestPath, `${JSON.stringify({ files, playlist }, null, 2)}\n`, 'utf8');
  return { files, playlist, manifestPath, skipped };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = new Set(process.argv.slice(2));
  if (args.has('--seed-defaults')) {
    seedDefaultM4aTracksIfMissing(DEFAULT_AUDIO_DIR);
  }
  const result = syncAudioManifest(DEFAULT_AUDIO_DIR, { compress: args.has('--compress') });
  for (const bad of result.skipped) {
    process.stderr.write(`[sync-audio] Fichier ignore (nom non conforme) : ${bad}\n`);
  }
  process.stdout.write(
    `[sync-audio] ${result.files.length} fichier(s) audio, ${result.playlist.length} piste(s) dans manifest.json\n`,
  );
}
