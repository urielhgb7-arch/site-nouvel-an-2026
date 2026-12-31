/**
 * @file storyboard.test.mjs
 * @brief Suite BDD/TDD native v17 pour « Minuit 2027 · Le Lac & Le Sanctuaire »
 *        (Chargement, Lac bleu GLSL, Lanternes musicales M4A, Cercle des 6 Pierres, Cartes & Securite).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const JS_DIR = path.join(PUBLIC_DIR, 'js');
const CSS_DIR = path.join(PUBLIC_DIR, 'css');
const ASSETS_DIR = path.join(PUBLIC_DIR, 'assets');
const VENDOR_DIR = path.join(PUBLIC_DIR, 'vendor', 'three');

const { WISHES, FIREWORK_PALETTE, STAGE_TIMINGS, PERF_LIMITS } = await import(
  '../public/js/config.js'
);
const {
  getStageForTime,
  getWishIndexForTime,
  getRiftProgress,
  getSixFadeProgress,
  getSevenDropProgress,
  getFinaleFlashAlpha,
  createPlaybackState,
  toggleSnow,
  replayState,
} = await import('../public/js/timeline.js');
const { samplePointsFromPixels } = await import('../public/js/text-sampler.js');
const { EVENTS_2026, FRIENDS_CARDS_2027 } = await import('../public/js/events-2026.js');
const { SPECIAL_CARDS_2027 } = await import('../public/js/special-cards-data.js');

const EXPECTED_WISHES = [
  'Heureuse Année',
  'Paix',
  'Santé',
  'Amour',
  'Joie',
  'Espoir',
  'Réussite',
];

describe('config.js - Palette 60/28/9/3, voeux et budgets', () => {
  it('WISHES contient exactement les 7 voeux attendus avec label et couleur hex', () => {
    assert.equal(WISHES.length, 7);
    assert.deepEqual(
      WISHES.map((w) => w.label),
      EXPECTED_WISHES,
    );
    for (const wish of WISHES) {
      assert.match(wish.color, /^#[0-9A-Fa-f]{6}$/);
    }
  });

  it('FIREWORK_PALETTE ne contient que des couleurs hex valides', () => {
    assert.ok(Array.isArray(FIREWORK_PALETTE) && FIREWORK_PALETTE.length >= 4);
    for (const hex of FIREWORK_PALETTE) {
      assert.match(hex, /^#[0-9A-Fa-f]{6}$/);
    }
  });

  it('STAGE_TIMINGS et PERF_LIMITS sont positifs et coherents', () => {
    assert.ok(STAGE_TIMINGS.S1_GATHERING_MS > 0);
    assert.ok(STAGE_TIMINGS.S2_RIFT_WISHES_MS > 0);
    assert.ok(STAGE_TIMINGS.S3_DROP_SEVEN_MS > 0);
    assert.ok(STAGE_TIMINGS.S4_GRAND_FINALE_MS > 0);
    assert.ok(STAGE_TIMINGS.WISH_DURATION_MS > 0);
    assert.ok(STAGE_TIMINGS.WISH_DURATION_MS * WISHES.length <= STAGE_TIMINGS.S2_RIFT_WISHES_MS);
    assert.equal(PERF_LIMITS.maxDpr, 2);
    assert.ok(PERF_LIMITS.mobileMaxParticles > 0);
    assert.ok(PERF_LIMITS.desktopMaxParticles >= PERF_LIMITS.mobileMaxParticles);
  });
});

describe('timeline.js & text-sampler.js - Fonctions pures deterministes', () => {
  const s1End = STAGE_TIMINGS.S1_GATHERING_MS;
  const s2End = s1End + STAGE_TIMINGS.S2_RIFT_WISHES_MS;
  const s3End = s2End + STAGE_TIMINGS.S3_DROP_SEVEN_MS;
  const s4End = s3End + STAGE_TIMINGS.S4_GRAND_FINALE_MS;

  it('getStageForTime et getWishIndexForTime parcourent S1 -> S5', () => {
    assert.equal(getStageForTime(0), 'S1_GATHERING');
    assert.equal(getStageForTime(s1End), 'S2_RIFT_WISHES');
    assert.equal(getStageForTime(s2End), 'S3_DROP_SEVEN');
    assert.equal(getStageForTime(s3End), 'S4_GRAND_FINALE');
    assert.equal(getStageForTime(s4End), 'S5_EPILOGUE');
    assert.equal(getWishIndexForTime(0), -1);
    assert.equal(getWishIndexForTime(s1End), 0);
    assert.equal(getRiftProgress(0), 0);
    assert.equal(getSixFadeProgress(s3End + 100), 1);
    assert.equal(getSevenDropProgress(s3End + 100), 1);
    assert.equal(getFinaleFlashAlpha(s3End + 50, true), 0);

    const initial = createPlaybackState({ snowEnabled: true, reducedMotion: false });
    assert.equal(toggleSnow(initial).snowEnabled, false);
    assert.equal(replayState(initial).stage, 'S1_GATHERING');
  });

  it('samplePointsFromPixels retourne des coordonnees deterministes', () => {
    assert.deepEqual(samplePointsFromPixels(new Uint8ClampedArray(16 * 16 * 4), 16, 16, {}), []);
    const rgba = new Uint8ClampedArray(20 * 10 * 4);
    for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
    const a = samplePointsFromPixels(rgba, 20, 10, { step: 2, maxPoints: 30, seed: 7 });
    const b = samplePointsFromPixels(rgba, 20, 10, { step: 2, maxPoints: 30, seed: 7 });
    assert.equal(a.length, 30);
    assert.deepEqual(a, b);
  });
});

describe('Conformite v18 - Assets 3D Blender, Pierres 1:1, Audio CSP, Chargement 2 temps et Securite DOM', () => {
  it('tous les GLB actifs v18 (sanctuaire, montagnes, lanternes, 6 pierres 1:1) et Three.js MIT sont presents', () => {
    for (const glb of [
      'scene-nouvel-an.glb',
      'alpine-mountains.glb',
      'lantern-3d.glb',
      'lake-lantern.glb',
      'infinity-stones.glb',
    ]) {
      assert.ok(fs.statSync(path.join(ASSETS_DIR, glb)).size > 5000, `GLB manquant ou vide: ${glb}`);
    }
    assert.ok(fs.existsSync(path.join(VENDOR_DIR, 'LICENSE')));
    assert.ok(fs.existsSync(path.join(VENDOR_DIR, 'three.module.min.js')));
    assert.ok(fs.existsSync(path.join(VENDOR_DIR, 'loaders', 'GLTFLoader.js')));
  });

  it('SPECIAL_CARDS_2027 reference les 6 photos detourees des Pierres et les 6 stickers die-cut existants', () => {
    assert.equal(EVENTS_2026.length, 8);
    assert.equal(FRIENDS_CARDS_2027.length, 6);
    assert.equal(SPECIAL_CARDS_2027.length, 6);
    for (const card of SPECIAL_CARDS_2027) {
      const stonePath = path.join(ASSETS_DIR, 'stones', `stone-${card.slug}.png`);
      const stickerPath = path.join(ASSETS_DIR, 'stickers', `sticker-${card.slug}.png`);
      assert.ok(fs.statSync(stonePath).size > 2000, `Image pierre manquante: stone-${card.slug}.png`);
      assert.ok(fs.statSync(stickerPath).size > 2000, `Sticker manquant: sticker-${card.slug}.png`);
    }
  });

  it('vercel.json autorise media-src self blob: pour l audio M4A et img/connect blob: pour WebGL', () => {
    const vercelCfg = fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8');
    assert.match(vercelCfg, /img-src 'self' data: blob:/);
    assert.match(vercelCfg, /media-src 'self' blob:/);
    assert.match(vercelCfg, /connect-src 'self' blob:/);
  });

  it('index.html expose le chargement SVG 12 lanternes, la modale de choix musical et un header epure sans liens parasites', () => {
    const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
    assert.match(html, /id="ny-loader"/);
    assert.match(html, /id="ny-lake-svg"/);
    assert.match(html, /id="music-choice-modal"/);
    assert.match(html, /id="loader-track-list"/);
    assert.match(html, /id="ny-enter-sound"/);
    assert.match(html, /id="sound-btn"[^>]*aria-pressed=/);
    assert.match(html, /id="playlist-menu-btn"[^>]*aria-haspopup="menu"/);
    assert.match(html, /id="playlist-popover"[^>]*role="menu"/);
    assert.match(html, /id="track-toast"/);
    assert.doesNotMatch(html, /Atelier Boutons/);
    assert.doesNotMatch(html, /Les 6 Cartes/);
    assert.doesNotMatch(html, /Minuit à l'Abri/);
  });

  it('securite DOM stricte (zero innerHTML/eval), masquage scrollbar grise et prefers-reduced-motion dans CSS et JS', () => {
    const css = fs.readFileSync(path.join(CSS_DIR, 'style.css'), 'utf8');
    assert.match(css, /prefers-reduced-motion/);
    assert.match(css, /scrollbar-width:\s*none/);

    const jsFiles = fs
      .readdirSync(JS_DIR)
      .filter((f) => f.endsWith('.js') && !f.startsWith('preview-logo-vouh'))
      .map((f) => path.join(JS_DIR, f));

    let hasReducedJs = false;
    for (const fp of jsFiles) {
      const code = fs.readFileSync(fp, 'utf8');
      if (code.includes('prefers-reduced-motion')) hasReducedJs = true;
      const stripped = code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      assert.doesNotMatch(
        stripped,
        /\binnerHTML\b|\bouterHTML\b|\binsertAdjacentHTML\b|\bdocument\.write\b|\beval\s*\(|\bnew\s+Function\b/,
        `Sink DOM dangereux detecte dans ${path.basename(fp)}`,
      );
    }
    assert.equal(hasReducedJs, true);
  });
});
