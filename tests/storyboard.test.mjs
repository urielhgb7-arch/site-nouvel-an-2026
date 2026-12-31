/**
 * @file storyboard.test.mjs
 * @brief Suite BDD/TDD native pour la scene 3D Nouvel An 2027 (Blender + Three.js + VFX).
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

describe('timeline.js - Machine a etats 5 actes (S1 -> S5)', () => {
  const s1End = STAGE_TIMINGS.S1_GATHERING_MS;
  const s2End = s1End + STAGE_TIMINGS.S2_RIFT_WISHES_MS;
  const s3End = s2End + STAGE_TIMINGS.S3_DROP_SEVEN_MS;
  const s4End = s3End + STAGE_TIMINGS.S4_GRAND_FINALE_MS;

  it('getStageForTime parcourt S1_GATHERING -> S5_EPILOGUE', () => {
    assert.equal(getStageForTime(0), 'S1_GATHERING');
    assert.equal(getStageForTime(s1End - 1), 'S1_GATHERING');
    assert.equal(getStageForTime(s1End), 'S2_RIFT_WISHES');
    assert.equal(getStageForTime(s2End - 1), 'S2_RIFT_WISHES');
    assert.equal(getStageForTime(s2End), 'S3_DROP_SEVEN');
    assert.equal(getStageForTime(s3End - 1), 'S3_DROP_SEVEN');
    assert.equal(getStageForTime(s3End), 'S4_GRAND_FINALE');
    assert.equal(getStageForTime(s4End - 1), 'S4_GRAND_FINALE');
    assert.equal(getStageForTime(s4End), 'S5_EPILOGUE');
  });

  it('getWishIndexForTime retourne 0..6 en S2_RIFT_WISHES et -1 ailleurs', () => {
    assert.equal(getWishIndexForTime(0), -1);
    assert.equal(getWishIndexForTime(s1End), 0);
    assert.equal(getWishIndexForTime(s1End + STAGE_TIMINGS.WISH_DURATION_MS * 3 + 5), 3);
    assert.equal(getWishIndexForTime(s2End - 1), WISHES.length - 1);
    assert.equal(getWishIndexForTime(s2End), -1);
  });

  it('getRiftProgress s ouvre en S2 puis se referme doucement en fin de S3', () => {
    assert.equal(getRiftProgress(0), 0);
    assert.ok(getRiftProgress(s1End + 1500) > 0.5);
    assert.ok(getRiftProgress(s2End + STAGE_TIMINGS.S3_DROP_SEVEN_MS * 0.5) <= 1);
    assert.equal(getRiftProgress(s4End + 1000), 0);
  });

  it('getSixFadeProgress et getSevenDropProgress orchestrent 2026 -> 2027 en S3', () => {
    assert.equal(getSixFadeProgress(0), 0);
    assert.equal(getSevenDropProgress(0), 0);
    const midS3 = s2End + STAGE_TIMINGS.S3_DROP_SEVEN_MS * 0.5;
    assert.ok(getSixFadeProgress(midS3) > 0.2 && getSixFadeProgress(midS3) <= 1);
    assert.ok(getSevenDropProgress(midS3) > 0.2 && getSevenDropProgress(midS3) <= 1);
    assert.equal(getSixFadeProgress(s3End + 100), 1);
    assert.equal(getSevenDropProgress(s3End + 100), 1);
  });

  it('getFinaleFlashAlpha reste borne dans [0, 0.88] et vaut 0 en reducedMotion', () => {
    let maxFlash = 0;
    for (let dt = 0; dt <= STAGE_TIMINGS.S4_GRAND_FINALE_MS; dt += 50) {
      const a = getFinaleFlashAlpha(s3End + dt, false);
      assert.ok(a >= 0 && a <= 0.88);
      if (a > maxFlash) maxFlash = a;
      assert.equal(getFinaleFlashAlpha(s3End + dt, true), 0);
    }
    assert.ok(maxFlash > 0.5, 'Le bouquet final doit produire un flash lumineux perceptible');
  });

  it('createPlaybackState, toggleSnow et replayState gerent double-clic et reducedMotion', () => {
    const initial = createPlaybackState({ snowEnabled: true, reducedMotion: false });
    assert.equal(initial.stage, 'S1_GATHERING');
    assert.equal(initial.elapsedMs, 0);

    const noSnow = toggleSnow({ ...initial, elapsedMs: 12000, stage: 'S2_RIFT_WISHES' });
    assert.equal(noSnow.snowEnabled, false);
    assert.equal(noSnow.elapsedMs, 12000);

    const replayed = replayState(replayState(noSnow));
    assert.equal(replayed.elapsedMs, 0);
    assert.equal(replayed.stage, 'S1_GATHERING');
    assert.equal(replayed.snowEnabled, false);

    const reduced = createPlaybackState({ snowEnabled: false, reducedMotion: true });
    assert.equal(reduced.stage, 'S5_EPILOGUE');
    assert.equal(replayState(reduced).stage, 'S5_EPILOGUE');
  });
});

describe('text-sampler.js - Echantillonnage deterministe RGBA', () => {
  it('retourne [] sur un buffer transparent et borne/plafonne les points opaques', () => {
    assert.deepEqual(samplePointsFromPixels(new Uint8ClampedArray(16 * 16 * 4), 16, 16, {}), []);

    const width = 40;
    const height = 20;
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;

    const a = samplePointsFromPixels(rgba, width, height, { step: 2, maxPoints: 80, seed: 42 });
    const b = samplePointsFromPixels(rgba, width, height, { step: 2, maxPoints: 80, seed: 42 });
    assert.equal(a.length, 80);
    assert.deepEqual(a, b);
    for (const pt of a) {
      assert.ok(pt.x >= 0 && pt.x < width && pt.y >= 0 && pt.y < height);
    }
  });
});

describe('Conformite statique - Assets Blender, Vendor MIT, Budget, A11y et Securite', () => {
  it('les assets Blender 1:1 (Clairiere PBR sans mannequin, Main riggee 18 os, Stormbreaker, Gant 2K rigge 12 os) et Three.js MIT sont presents', () => {
    assert.ok(fs.statSync(path.join(ASSETS_DIR, 'scene-nouvel-an.glb')).size > 100000);
    assert.ok(fs.statSync(path.join(ASSETS_DIR, 'fp-hands-rigged.glb')).size > 100000);
    assert.ok(fs.statSync(path.join(ASSETS_DIR, 'stormbreaker.glb')).size > 500000);
    assert.ok(fs.statSync(path.join(ASSETS_DIR, 'infinity-gauntlet.glb')).size > 500000);
    assert.ok(fs.statSync(path.join(ASSETS_DIR, 'infinity-gauntlet-rigged.glb')).size > 500000);
    assert.ok(fs.statSync(path.join(ASSETS_DIR, 'poster-nouvel-an.png')).size > 20000);
    assert.equal(fs.existsSync(path.join(ASSETS_DIR, 'bifrost-seal.webp')), false);
    assert.ok(fs.existsSync(path.join(VENDOR_DIR, 'LICENSE')));
    assert.ok(fs.existsSync(path.join(VENDOR_DIR, 'three.module.min.js')));
    assert.ok(fs.existsSync(path.join(VENDOR_DIR, 'loaders', 'GLTFLoader.js')));
  });

  it('EVENTS_2026 expose 8 ouvertures 2026 et FRIENDS_CARDS_2027 lie 6 cartes aux 6 Pierres d Infini', () => {
    assert.equal(EVENTS_2026.length, 8);
    for (const ev of EVENTS_2026) {
      assert.ok(ev.id && ev.title && ev.summary);
      assert.match(ev.accent, /^#[0-9A-Fa-f]{6}$/);
    }
    assert.equal(FRIENDS_CARDS_2027.length, 6);
    const stones = new Set(FRIENDS_CARDS_2027.map((c) => c.stone));
    assert.deepEqual(stones, new Set(['space', 'power', 'reality', 'time', 'mind', 'soul']));
  });

  it('vercel.json autorise blob: dans CSP img-src et connect-src pour les textures GLB WebP embarquees', () => {
    const vercelCfg = fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8');
    assert.match(vercelCfg, /img-src 'self' data: blob:/);
    assert.match(vercelCfg, /connect-src 'self' blob:/);
  });

  it('le code applicatif propre (public/js/*.js + public/css/*.css) reste < 130 Ko', () => {
    const jsFiles = fs.readdirSync(JS_DIR).filter((f) => f.endsWith('.js')).map((f) => path.join(JS_DIR, f));
    const cssFiles = fs.readdirSync(CSS_DIR).filter((f) => f.endsWith('.css')).map((f) => path.join(CSS_DIR, f));
    let total = 0;
    for (const fp of [...jsFiles, ...cssFiles]) {
      total += fs.statSync(fp).size;
    }
    assert.ok(total < 130 * 1024, `Budget 130 Ko depasse: ${total} octets`);
  });

  it('index.html declare favicon inline, controles accessibles et liaison Minuit a l Abri', () => {
    const html = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
    assert.match(html, /rel="icon"[^>]*href="data:/);
    assert.match(html, /aria-pressed=/);
    assert.match(html, /Rejouer/);
    assert.match(html, /https:\/\/minuit-a-labri\.vercel\.app\//);
    assert.match(html, /aria-live="polite"/);
    assert.match(html, /poster-nouvel-an\.png/);
  });

  it('securite DOM stricte et prefers-reduced-motion dans CSS et JS', () => {
    const css = fs.readFileSync(path.join(CSS_DIR, 'style.css'), 'utf8');
    const jsFiles = fs.readdirSync(JS_DIR).filter((f) => f.endsWith('.js')).map((f) => path.join(JS_DIR, f));
    assert.match(css, /prefers-reduced-motion/);
    let hasReducedJs = false;
    for (const fp of jsFiles) {
      const code = fs.readFileSync(fp, 'utf8');
      if (code.includes('prefers-reduced-motion')) hasReducedJs = true;
      assert.doesNotMatch(code, /\binnerHTML\b|\bouterHTML\b|\binsertAdjacentHTML\b|\bdocument\.write\b|\beval\s*\(|\bnew\s+Function\b/);
    }
    assert.equal(hasReducedJs, true);
  });
});
