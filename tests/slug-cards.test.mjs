/**
 * @file slug-cards.test.mjs
 * @brief Suite BDD/TDD pour les liens personnels /<prenom> proteges par code secret
 *        (PBKDF2-SHA256 -> AES-256-GCM, hash de slug SHA-256, rewrite Vercel sans PII).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeSlugFileId,
  decryptCardV3,
  decryptCardWithPasscode,
  encryptCardV3,
  encryptCardWithPasscode,
  generateReadablePasscode,
  generateShortToken,
  normalizePasscode,
  normalizeSlug,
  parseShortTokenHash,
} from '../public/js/crypto.mjs';
import { buildSlugCards } from '../scripts/build-slug-cards.mjs';
import {
  TARGET_MIDNIGHT_MS,
  formatCountdownClock,
  isCardOpenTime,
} from '../public/js/personal-slug.js';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('crypto.mjs v2 - Slug SHA-256 & PBKDF2-SHA256 AES-256-GCM', () => {
  it('normalizeSlug et computeSlugFileId produisent un identifiant anonyme p-<16hex>', async () => {
    assert.equal(normalizeSlug('Bérénice'), 'berenice');
    assert.equal(normalizeSlug('  Équipe Unedy! '), 'equipe-unedy');
    const a = await computeSlugFileId('Bérénice');
    const b = await computeSlugFileId('berenice');
    assert.equal(a, b);
    assert.match(a, /^p-[0-9a-f]{16}$/);
  });

  it('generateReadablePasscode respecte XXXXX-XXXXX et decryptCardWithPasscode fait un aller-retour sur', async () => {
    const code = generateReadablePasscode();
    assert.match(code, /^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/);
    assert.equal(normalizePasscode(` ${code.toLowerCase()} `), code.replace('-', ''));

    const slugId = await computeSlugFileId('test-ami');
    const payload = { style: 'bleu-wave', recipient: 'Test Ami', title: 'Cap 2027', message: 'Secret 2027' };
    const enc = await encryptCardWithPasscode(payload, slugId, code, 10000);
    assert.equal(enc[0], 2);

    const dec = await decryptCardWithPasscode(enc, slugId, code.toLowerCase().replace('-', ' '), 10000);
    assert.deepEqual(dec, payload);

    await assert.rejects(
      () => decryptCardWithPasscode(enc, slugId, 'WRONG-CODE2', 10000),
      'Un mauvais code doit etre rejete',
    );
    const otherSlugId = await computeSlugFileId('autre-ami');
    await assert.rejects(
      () => decryptCardWithPasscode(enc, otherSlugId, code, 10000),
      'Un slugId AAD altere doit etre rejete',
    );
  });

  it('encryptCardV3 / decryptCardV3 assure un lien 1-clic /<prenom>#<16car> sur (HKDF 96 bits)', async () => {
    const token = generateShortToken();
    assert.equal(parseShortTokenHash(`#${token}`), token);
    assert.equal(parseShortTokenHash('#trop-court'), null);
    assert.equal(parseShortTokenHash('#c=abc.def'), null);

    const slugId = await computeSlugFileId('ami-v3');
    const payload = { style: 'bleu-wave', recipient: 'Ami V3', title: 'Cap 2027', message: 'Direct 1 clic' };
    const enc = await encryptCardV3(payload, slugId, token);
    assert.equal(enc[0], 3);
    assert.deepEqual(await decryptCardV3(enc, slugId, token), payload);

    await assert.rejects(() => decryptCardV3(enc, slugId, generateShortToken()));
    const otherSlugId = await computeSlugFileId('autre-v3');
    await assert.rejects(() => decryptCardV3(enc, otherSlugId, token));
  });
});

describe('vercel.json & scripts/build-slug-cards.mjs', () => {
  it('vercel.json definit un rewrite generique sans prenom vers / (compatible cleanUrls)', () => {
    const cfg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8'));
    assert.ok(Array.isArray(cfg.rewrites) && cfg.rewrites.length >= 1);
    const raw = JSON.stringify(cfg.rewrites);
    assert.equal(cfg.rewrites[0].destination, '/');
    assert.equal(raw.includes('.html'), false, 'destination ne doit pas contenir .html avec cleanUrls: true');
    for (const name of ['exau', 'berenice', 'mariano', 'adler', 'samuel', 'marion']) {
      assert.equal(raw.toLowerCase().includes(name), false, `Nom prive expose dans vercel.json: ${name}`);
    }
  });

  it('buildSlugCards compile des fichiers p-<hex>.enc anonymes et conserve les codes avec --keep-codes', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vouh-slug-test-'));
    try {
      const input = path.join(tmpDir, 'cartes.json');
      const outDir = path.join(tmpDir, 'cards');
      const md = path.join(tmpDir, 'LIENS.md');
      const csv = path.join(tmpDir, 'liens.csv');
      const codes = path.join(tmpDir, 'codes.json');
      fs.writeFileSync(input, JSON.stringify([
        { id: 'card-07', style: 'bleu-wave', recipient: 'Ami Un', title: 'T1', message: 'Hello 2027' },
      ]), 'utf8');

      const r1 = await buildSlugCards(['--input', input, '--out-dir', outDir, '--md', md, '--csv', csv, '--codes', codes]);
      assert.equal(r1.length, 1);
      assert.match(r1[0].link, /\/mariano$/);
      assert.ok(fs.existsSync(path.join(outDir, `${r1[0].slugId}.enc`)));

      const r2 = await buildSlugCards(['--input', input, '--out-dir', outDir, '--md', md, '--csv', csv, '--codes', codes, '--keep-codes']);
      assert.equal(r2[0].passcode, r1[0].passcode);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('Porte de minuit 2027 sur "Ouvrir ma carte 3D"', () => {
  it('verrouille avant minuit (sans ?admin=1), deverrouille a minuit ou avec ?admin=1', () => {
    assert.equal(isCardOpenTime(TARGET_MIDNIGHT_MS - 60_000, ''), false);
    assert.equal(isCardOpenTime(TARGET_MIDNIGHT_MS - 1, ''), false);
    assert.equal(isCardOpenTime(TARGET_MIDNIGHT_MS - 60_000, '?admin=1'), true);
    assert.equal(isCardOpenTime(TARGET_MIDNIGHT_MS, ''), true);
    assert.equal(isCardOpenTime(TARGET_MIDNIGHT_MS + 5_000, ''), true);
    assert.equal(formatCountdownClock(3_661_000), '01:01:01');
    assert.equal(formatCountdownClock(-500), '00:00:00');
  });

  it('carte-speciale.js applique aussi la porte de minuit sur les cartes privees', () => {
    const src = fs.readFileSync(path.join(ROOT_DIR, 'public', 'js', 'carte-speciale.js'), 'utf8');
    assert.match(src, /isCardOpenTime\(/);
    assert.match(src, /showMidnightSeal\(/);
    assert.match(src, /enhanceBrassButton\(/);
  });
});
