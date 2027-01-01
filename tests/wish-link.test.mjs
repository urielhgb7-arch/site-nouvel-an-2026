/**
 * @file wish-link.test.mjs
 * @brief Tests unitaires des liens de voeux sans serveur (UTF-8 base64url apres #), validation et feux d'artifice.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  encodeWishHash,
  decodeWishFromHash,
  buildWishShareLinks,
  normalizeWish,
} from '../public/js/wish-link.js';
import { createFireworksPhysics, SHELL_TYPES } from '../public/js/fireworks-engine.js';
import { computeSolarState } from '../public/js/solar-cycle.js';

describe('wish-link.js - Liens personnels UTF-8 base64url sans serveur', () => {
  it('effectue un aller-retour fidele avec accents et emojis', () => {
    const input = {
      to: 'Maéva',
      from: 'Uriel',
      msg: 'Que 2027 t’apporte la paix, la joie et mille lumières sur le lac ✨',
      theme: 'aurore',
    };
    const hash = encodeWishHash(input);
    assert.match(hash, /^#v=[A-Za-z0-9_-]+$/);
    const decoded = decodeWishFromHash(hash);
    assert.deepEqual(decoded, input);
  });

  it('rejette les hash malformes, themes inconnus ou donnees vides', () => {
    assert.equal(decodeWishFromHash(''), null);
    assert.equal(decodeWishFromHash('#v=!!!invalid!!!'), null);
    assert.equal(decodeWishFromHash('#v=e30'), null);
    assert.equal(normalizeWish({ to: '', msg: 'Bonjour' }), null);
    const clean = normalizeWish({ to: 'Léo', from: '', msg: 'Bonne année\u0007 !', theme: 'hacker' });
    assert.equal(clean?.theme, 'or');
    assert.equal(clean?.from, 'Un proche');
    assert.doesNotMatch(clean?.msg || '', /\u0007/);
  });

  it('buildWishShareLinks produit une URL WhatsApp et un lien #v= propres', () => {
    const { url, whatsappUrl } = buildWishShareLinks(
      { to: 'Amina', from: 'Uriel', msg: 'Santé et réussite !', theme: 'feu' },
      'https://site-nouvel-an-2026-sooty.vercel.app/',
    );
    assert.ok(url.startsWith('https://site-nouvel-an-2026-sooty.vercel.app/#v='));
    assert.ok(whatsappUrl.startsWith('https://wa.me/?text='));
  });
});

describe('fireworks-engine.js - 7 types physiques & cycle complet', () => {
  it('simule les 7 types de bombes avec flash, fumee et extinction naturelle', () => {
    assert.equal(SHELL_TYPES.length, 7);
    let flashCount = 0;
    const fw = createFireworksPhysics({
      maxStars: 900,
      onFlash: () => { flashCount += 1; },
    });
    SHELL_TYPES.forEach((type, i) => {
      fw.launchShell(i * 2, 11, -20, { type, palette: i });
    });
    for (let t = 0; t < 60; t += 1) fw.step(0.05);
    assert.ok(flashCount >= 7, 'Chaque type doit produire un flash a l’eclat');
    assert.ok(fw.smoke.length > 0, 'La fumee persistante doit apparaitre');
    assert.ok(fw.stars.length > 50, 'Les etoiles doivent briller');
    assert.ok(Array.isArray(fw.flares), 'Les halos optiques starburst doivent etre exposes');
    for (let t = 0; t < 160; t += 1) fw.step(0.05);
    assert.equal(fw.stars.length, 0, 'Toutes les etoiles doivent s’eteindre proprement');
  });
});

describe('solar-cycle.js - Cycle solaire/lunaire synchronise sur l heure reelle', () => {
  it('produit un jour lumineux a midi, un coucher dore a 18h et une nuit etoilee a 23h', () => {
    const noon = computeSolarState(12.5);
    assert.equal(noon.label, 'Jour');
    assert.equal(noon.sunVisible, true);
    assert.equal(noon.starAlpha, 0);
    assert.ok(noon.sunPos.y > 25);

    const sunset = computeSolarState(18.0);
    assert.equal(sunset.label, 'Coucher');
    assert.ok(sunset.horizon[0] > sunset.horizon[2], 'Horizon du coucher doit etre chaud/ambre');

    const night = computeSolarState(23.0);
    assert.equal(night.label, 'Nuit');
    assert.equal(night.sunVisible, false);
    assert.ok(night.starAlpha > 0.8);
    assert.ok(night.moonAlpha > 0.8);
  });
});
