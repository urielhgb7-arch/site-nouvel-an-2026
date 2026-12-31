/**
 * @file private-cards.test.mjs
 * @brief Suite BDD/TDD (US-16) pour les cartes privees chiffrees AES-256-GCM :
 *        module crypto.mjs, 9 themes neutres a 1 seule Pierre, build-cards.mjs,
 *        favicon VOUH S1, mode chiffre #c=... et zero fuite PII dans public/.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const JS_DIR = path.join(PUBLIC_DIR, 'js');
const ASSETS_VIP_DIR = path.join(PUBLIC_DIR, 'assets', 'vip');
const ASSETS_STONES_DIR = path.join(PUBLIC_DIR, 'assets', 'stones');
const CARDS_DIR = path.join(PUBLIC_DIR, 'cards');
const CRYPTO_PATH = path.join(JS_DIR, 'crypto.mjs');
const THEMES_PATH = path.join(JS_DIR, 'card-themes-2027.js');
const BUILD_CARDS_PATH = path.join(ROOT_DIR, 'scripts', 'build-cards.mjs');

const EXPECTED_NEUTRAL_STYLES = Object.freeze([
  'violet-papillon',
  'love-clair',
  'rouge-bleu',
  'rose-violet-vip',
  'unedy-emeraude',
  'multivers-doux',
  'bleu-wave',
  'bleu-ete',
  'bleu-cyber',
]);

const VALID_STONE_SLUGS = Object.freeze([
  'espace',
  'esprit',
  'realite',
  'pouvoir',
  'temps',
  'ame',
]);

const FORBIDDEN_PII_NAMES = Object.freeze([
  'Exaucée',
  'Bérénice',
  'Christina',
  'Mariano',
  'Adler',
  'Samuel',
  'Marion',
  'Yoela',
  'Choubella',
  'Ciliès',
  'Leslie',
  'Gracia',
  'Kelly',
  'Tiphaine',
  'Godwina',
]);

/**
 * @brief Normalise une chaine en minuscules sans diacritiques pour la detection PII.
 * @param {string} value Chaine source.
 * @return {string} Chaine normalisee ASCII/NFD.
 */
function normalizeNoAccents(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * @brief Calcule le ratio de contraste WCAG 2.1 entre deux couleurs hexadecimales #RRGGBB.
 * @param {string} hexA Premiere couleur hex (#RRGGBB).
 * @param {string} hexB Deuxieme couleur hex (#RRGGBB).
 * @return {number} Ratio de contraste dans [1, 21].
 */
function computeWcagContrast(hexA, hexB) {
  const toLuminance = (hex) => {
    const clean = String(hex || '').trim().replace(/^#/, '');
    assert.match(clean, /^[0-9A-Fa-f]{6}$/, `Couleur hex invalide: ${hex}`);
    const channels = [0, 2, 4].map((offset) => {
      const srgb = Number.parseInt(clean.slice(offset, offset + 2), 16) / 255;
      return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  };
  const l1 = toLuminance(hexA);
  const l2 = toLuminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

/**
 * @brief Encode un tampon binaire en Base64URL sans padding (=).
 * @param {Uint8Array} bytes Octets source.
 * @return {string} Chaine Base64URL.
 */
function toBase64Url(bytes) {
  return Buffer.from(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

/**
 * @brief Charge dynamiquement un module ES depuis son chemin absolu afin de rapporter
 *        un echec RED precis par test tant que le module n'est pas implemente.
 * @param {string} absPath Chemin absolu du module cible.
 * @return {Promise<Record<string, any>>} Exports du module.
 */
async function importModuleStrict(absPath) {
  assert.ok(fs.existsSync(absPath), `Module attendu manquant: ${path.relative(ROOT_DIR, absPath)}`);
  return import(`${pathToFileURL(absPath).href}?t=${Date.now()}`);
}

/**
 * @brief Liste recursivement tous les fichiers d'un repertoire correspondant a un filtre.
 * @param {string} dirPath Repertoire racine.
 * @param {(filePath: string) => boolean} predicate Predicat de selection.
 * @return {string[]} Liste triee des chemins absolus.
 */
function collectFilesRecursive(dirPath, predicate = () => true) {
  if (!fs.existsSync(dirPath)) return [];
  const results = [];
  const stack = [dirPath];
  while (stack.length > 0) {
    const current = stack.pop();
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile() && predicate(fullPath)) {
        results.push(fullPath);
      }
    }
  }
  return results.sort();
}

/**
 * @brief Verifie la presence du favicon officiel VOUH S1 Interlock dans un document HTML.
 * @param {string} html Contenu HTML a inspecter.
 * @param {string} label Nom du fichier HTML pour les messages d'assertion.
 * @return {void}
 */
function assertHasVouhS1Favicon(html, label) {
  const iconMatch = html.match(/<link\b[^>]*rel=["']icon["'][^>]*>/i);
  assert.ok(iconMatch, `${label} doit declarer une balise <link rel="icon">`);
  const hrefMatch = iconMatch[0].match(/href=["']([^"']+)["']/i);
  assert.ok(hrefMatch, `${label} doit definir l'attribut href sur son favicon`);

  let svgContent = '';
  const href = hrefMatch[1];
  if (href.startsWith('data:image/svg+xml')) {
    const commaIdx = href.indexOf(',');
    assert.ok(commaIdx !== -1, `${label}: data URI SVG malformee`);
    svgContent = decodeURIComponent(href.slice(commaIdx + 1));
  } else {
    const cleanRel = href.replace(/^\.\//, '');
    const svgPath = path.join(PUBLIC_DIR, cleanRel);
    assert.ok(fs.existsSync(svgPath), `${label}: fichier favicon manquant (${cleanRel})`);
    svgContent = fs.readFileSync(svgPath, 'utf8');
  }

  assert.doesNotMatch(
    svgContent,
    /points=["']32,8 46,32 32,56 18,32["']/,
    `${label}: l'ancien favicon losange doit etre remplace par VOUH S1`,
  );
  const hasS1Path =
    /M12\s+28h24l20\s+54h33l-13\s+32H44z/i.test(svgContent) &&
    /M48\s+28h64L94\s+72H70l10-24H56z/i.test(svgContent);
  const hasS1Polygon =
    /12,28\s+36,28\s+56,82\s+89,82\s+76,114\s+44,114/.test(svgContent) &&
    /48,28\s+112,28\s+94,72\s+70,72\s+80,48\s+56,48/.test(svgContent);
  assert.ok(
    hasS1Path || hasS1Polygon,
    `${label}: geometrie officielle VOUH S1 Interlock absente du favicon`,
  );
}

/**
 * @brief Convertit CARD_THEMES_2027 (Objet ou Tableau) en paires normalisees [id, theme].
 * @param {unknown} rawThemes Export CARD_THEMES_2027.
 * @return {Array<{id: string, theme: Record<string, any>}>} Entrees normalisees.
 */
function normalizeThemeEntries(rawThemes) {
  assert.ok(rawThemes && typeof rawThemes === 'object', 'CARD_THEMES_2027 doit etre un objet ou tableau');
  if (Array.isArray(rawThemes)) {
    return rawThemes.map((t) => ({
      id: String(t?.id || t?.styleId || ''),
      theme: t,
    }));
  }
  return Object.entries(rawThemes).map(([id, theme]) => ({ id, theme }));
}

describe('public/js/crypto.mjs - AES-256-GCM, AAD, Fragment #c= et WCAG AA', () => {
  it('exporte ALLOWED_STYLES contenant exactement les 9 identifiants neutres', async () => {
    const { ALLOWED_STYLES } = await importModuleStrict(CRYPTO_PATH);
    assert.ok(ALLOWED_STYLES != null, 'ALLOWED_STYLES doit etre exporte');
    const actual = Array.from(ALLOWED_STYLES);
    assert.equal(actual.length, 9, 'ALLOWED_STYLES doit contenir exactement 9 styles');
    assert.deepEqual([...actual].sort(), [...EXPECTED_NEUTRAL_STYLES].sort());
  });

  it('encryptCardPayload / decryptCardPayload effectue un aller-retour AES-256-GCM fidele', async () => {
    const { encryptCardPayload, decryptCardPayload } = await importModuleStrict(CRYPTO_PATH);
    const keyBytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
    const cardId = 'c9f1a2b3';
    const payload = {
      style: 'unedy-emeraude',
      recipient: 'Destinataire Test',
      kicker: 'CAP 2027',
      title: 'Nouvel Horizon',
      message: 'Message chiffre de test deterministe.',
      chapters: [
        { step: '01', label: 'Souvenir', headline: 'Premiere etape.' },
        { step: '02', label: 'Passage', headline: 'Deuxieme etape.' },
      ],
    };

    const encrypted = await encryptCardPayload(payload, cardId, keyBytes);
    assert.ok(encrypted instanceof Uint8Array, 'encryptCardPayload doit retourner un Uint8Array binaire');
    assert.ok(encrypted.length >= 1 + 12 + 16, 'Enveloppe .enc trop courte (version + IV + tag GCM)');
    assert.equal(encrypted[0], 1, 'Octet de version attendu a 0x01');

    const decrypted = await decryptCardPayload(encrypted, cardId, keyBytes);
    assert.deepEqual(decrypted, payload);
  });

  it('rejette le dechiffrement si cardId AAD altere, cle tronquee ou version invalide', async () => {
    const { encryptCardPayload, decryptCardPayload } = await importModuleStrict(CRYPTO_PATH);
    const keyBytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
    const cardId = 'card-aad-01';
    const payload = { style: 'violet-papillon', title: 'Test AAD', message: 'Secret' };

    const encrypted = await encryptCardPayload(payload, cardId, keyBytes);

    await assert.rejects(
      () => decryptCardPayload(encrypted, 'card-aad-tampered', keyBytes),
      'Doit rejeter si cardId AAD est altere',
    );

    await assert.rejects(
      () => decryptCardPayload(encrypted, cardId, keyBytes.subarray(0, 16)),
      'Doit rejeter si la cle est tronquee (16 octets au lieu de 32)',
    );

    const badVersion = new Uint8Array(encrypted);
    badVersion[0] = 99;
    await assert.rejects(
      () => decryptCardPayload(badVersion, cardId, keyBytes),
      'Doit rejeter si la version de l enveloppe est invalide',
    );
  });

  it('parseFragmentLink valide les fragments #c=<id>.<cle> sains et rejette les entrees invalides', async () => {
    const { parseFragmentLink } = await importModuleStrict(CRYPTO_PATH);
    const rawKey = new Uint8Array(32).fill(0x5a);
    const validB64Key = toBase64Url(rawKey);

    const parsed = parseFragmentLink(`#c=a1b2c3d4.${validB64Key}`);
    assert.ok(parsed, 'Un fragment #c=<id>.<cle> valide doit etre accepte');
    assert.equal(parsed.cardId, 'a1b2c3d4');
    assert.ok(parsed.keyBytes instanceof Uint8Array);
    assert.equal(parsed.keyBytes.length, 32);
    assert.deepEqual(parsed.keyBytes, rawKey);

    const invalidInputs = [
      '',
      '#',
      '#pierre=espace',
      '#c=onlyid',
      `#c=../secret.${validB64Key}`,
      `#c=sub/dir.${validB64Key}`,
      `#c=<script>.${validB64Key}`,
      '#c=a1b2c3d4.shortkey',
      `#c=a1b2c3d4.${validB64Key}.extra`,
      '#c=a1b2c3d4.!!!invalid_base64!!!',
      null,
    ];
    for (const bad of invalidInputs) {
      assert.equal(parseFragmentLink(bad), null, `Fragment invalide non rejete: ${String(bad)}`);
    }
  });

  it('computeWrappedTheme garantit un contraste WCAG AA >= 4.5:1 sur chacun des 9 styles', async () => {
    const { ALLOWED_STYLES, computeWrappedTheme } = await importModuleStrict(CRYPTO_PATH);
    for (const styleId of ALLOWED_STYLES) {
      const theme = computeWrappedTheme(styleId);
      assert.ok(theme && typeof theme === 'object', `Theme manquant pour ${styleId}`);
      assert.match(theme.bg, /^#[0-9A-Fa-f]{6}$/);
      assert.match(theme.surface, /^#[0-9A-Fa-f]{6}$/);
      assert.match(theme.text, /^#[0-9A-Fa-f]{6}$/);
      assert.match(theme.accent, /^#[0-9A-Fa-f]{6}$/);

      const bgContrast = computeWcagContrast(theme.text, theme.bg);
      const surfaceContrast = computeWcagContrast(theme.text, theme.surface);
      assert.ok(bgContrast >= 4.5, `Contraste text/bg insuffisant pour ${styleId}: ${bgContrast.toFixed(2)}`);
      assert.ok(
        surfaceContrast >= 4.5,
        `Contraste text/surface insuffisant pour ${styleId}: ${surfaceContrast.toFixed(2)}`,
      );
      if (typeof theme.contrastRatio === 'number') {
        assert.ok(theme.contrastRatio >= 4.5, `contrastRatio < 4.5 pour ${styleId}`);
      }
    }

    const fallback = computeWrappedTheme('style-inexistant');
    assert.ok(computeWcagContrast(fallback.text, fallback.bg) >= 4.5);
  });
});

describe('public/js/card-themes-2027.js - 9 themes neutres, 1 seule Pierre dediee et assets VIP reels', () => {
  it('exporte CARD_THEMES_2027 avec 9 themes, stoneSlug unique, couleurs lisibles et assets VIP existants', async () => {
    const { CARD_THEMES_2027 } = await importModuleStrict(THEMES_PATH);
    const entries = normalizeThemeEntries(CARD_THEMES_2027);
    assert.equal(entries.length, 9, 'CARD_THEMES_2027 doit definir exactement 9 themes');

    const ids = entries.map((e) => e.id).sort();
    assert.deepEqual(ids, [...EXPECTED_NEUTRAL_STYLES].sort());

    for (const { id, theme } of entries) {
      assert.equal(typeof theme.stoneSlug, 'string', `${id}: stoneSlug doit etre une chaine unique (1 Pierre)`);
      assert.ok(
        VALID_STONE_SLUGS.includes(theme.stoneSlug),
        `${id}: stoneSlug inconnu (${theme.stoneSlug})`,
      );
      const stoneFile = path.join(ASSETS_STONES_DIR, `stone-${theme.stoneSlug}.png`);
      assert.ok(fs.existsSync(stoneFile), `${id}: fichier Pierre manquant (${stoneFile})`);

      const bgHex = theme.bg || theme.bgHex;
      const textHex = theme.text || theme.textHex;
      const accentHex = theme.accent || theme.gemHex || theme.accentHex;
      assert.match(bgHex, /^#[0-9A-Fa-f]{6}$/, `${id}: couleur fond invalide`);
      assert.match(textHex, /^#[0-9A-Fa-f]{6}$/, `${id}: couleur texte invalide`);
      assert.match(accentHex, /^#[0-9A-Fa-f]{6}$/, `${id}: couleur accent invalide`);
      const contrast = computeWcagContrast(textHex, bgHex);
      assert.ok(contrast >= 4.5, `${id}: contraste texte/fond < 4.5 (${contrast.toFixed(2)})`);

      const assetCandidates = []
        .concat(theme.vipAssets || [])
        .concat(theme.assets || [])
        .concat(theme.stickers || [])
        .concat(theme.illustration ? [theme.illustration] : []);
      assert.ok(assetCandidates.length >= 1, `${id}: au moins 1 asset public/assets/vip/... est requis`);

      for (const relAsset of assetCandidates) {
        assert.equal(typeof relAsset, 'string', `${id}: chemin asset doit etre une chaine`);
        const normalizedRel = relAsset.replace(/^\.\//, '');
        assert.ok(
          normalizedRel.startsWith('assets/vip/'),
          `${id}: asset hors public/assets/vip/ (${relAsset})`,
        );
        const absAsset = path.join(PUBLIC_DIR, normalizedRel);
        assert.ok(fs.existsSync(absAsset), `${id}: asset VIP introuvable sur disque (${normalizedRel})`);
        assert.ok(fs.statSync(absAsset).size > 256, `${id}: asset VIP vide (${normalizedRel})`);
      }
    }
  });
});

describe('scripts/build-cards.mjs - Compilation .enc anonyme, LIENS.md, liens.csv safe et --keep', () => {
  it('compile cartes.json dans os.tmpdir(), nettoie les anciens .enc, supporte --keep et neutralise les formules CSV', async () => {
    const { decryptCardPayload, parseFragmentLink } = await importModuleStrict(CRYPTO_PATH);
    await importModuleStrict(BUILD_CARDS_PATH);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vouh-cards-test-'));
    try {
      const inputJson = path.join(tmpDir, 'cartes.json');
      const outCardsDir = path.join(tmpDir, 'cards');
      const mdPath = path.join(tmpDir, 'LIENS.md');
      const csvPath = path.join(tmpDir, 'liens.csv');
      fs.mkdirSync(outCardsDir, { recursive: true });

      const sampleCards = [
        {
          style: 'unedy-emeraude',
          recipient: 'Alpha Test',
          title: 'Horizon 2027',
          message: 'Tous mes voeux pour 2027.',
          chapters: [
            { step: '01', label: 'Souvenir', headline: 'Chapitre un.' },
            { step: '02', label: 'Passage', headline: 'Chapitre deux.' },
          ],
        },
        {
          style: 'bleu-cyber',
          recipient: '=CMD|"/C calc"!A0',
          title: '+SUM(1,2)',
          message: '-1+1 @evil\t=HYPERLINK("http://x")',
          chapters: [
            { step: '01', label: 'Test', headline: 'Securite CSV.' },
            { step: '02', label: 'Suite', headline: 'Neutralisation active.' },
          ],
        },
      ];
      fs.writeFileSync(inputJson, JSON.stringify(sampleCards, null, 2), 'utf8');

      // Ancien fichier .enc qui doit etre nettoye par defaut
      const staleEnc = path.join(outCardsDir, 'stale-legacy.enc');
      fs.writeFileSync(staleEnc, new Uint8Array([1, 2, 3, 4]));

      execFileSync(
        process.execPath,
        [
          BUILD_CARDS_PATH,
          '--input',
          inputJson,
          '--out-dir',
          outCardsDir,
          '--md',
          mdPath,
          '--csv',
          csvPath,
        ],
        { stdio: 'pipe' },
      );

      assert.equal(fs.existsSync(staleEnc), false, 'Les anciens .enc doivent etre supprimes sans --keep');
      assert.ok(fs.existsSync(mdPath), 'LIENS.md doit etre genere');
      assert.ok(fs.existsSync(csvPath), 'liens.csv doit etre genere');

      const encFiles = fs.readdirSync(outCardsDir).filter((f) => f.endsWith('.enc'));
      assert.equal(encFiles.length, 2, 'Exactement 2 fichiers .enc attendus');
      for (const fileName of encFiles) {
        const lower = fileName.toLowerCase();
        assert.equal(lower.includes('alpha'), false, 'Le nom .enc ne doit contenir aucun prenom');
        assert.equal(lower.includes('unedy'), false, 'Le nom .enc ne doit contenir aucun nom de style');
      }

      const mdText = fs.readFileSync(mdPath, 'utf8');
      const linkMatches = mdText.match(/#c=[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g) || [];
      assert.equal(linkMatches.length, 2, 'LIENS.md doit exposer 2 liens #c=<id>.<cle>');

      for (const fragment of linkMatches) {
        const parsed = parseFragmentLink(fragment);
        assert.ok(parsed, `Lien genere invalide: ${fragment}`);
        const encPath = path.join(outCardsDir, `${parsed.cardId}.enc`);
        assert.ok(fs.existsSync(encPath), `Fichier .enc correspondant absent: ${parsed.cardId}.enc`);
        const cipherBytes = new Uint8Array(fs.readFileSync(encPath));
        const plain = await decryptCardPayload(cipherBytes, parsed.cardId, parsed.keyBytes);
        assert.ok(plain && typeof plain.title === 'string');
      }

      // Verification anti-injection de formules CSV
      const csvText = fs.readFileSync(csvPath, 'utf8');
      assert.doesNotMatch(csvText, /(?:^|,)"?=/m, 'Injection CSV (=) non neutralisee');
      assert.doesNotMatch(csvText, /(?:^|,)"?\+/m, 'Injection CSV (+) non neutralisee');
      assert.doesNotMatch(csvText, /(?:^|,)"?-/m, 'Injection CSV (-) non neutralisee');
      assert.doesNotMatch(csvText, /(?:^|,)"?@/m, 'Injection CSV (@) non neutralisee');
      assert.doesNotMatch(csvText, /(?:^|,)"?\t/m, 'Injection CSV (tab) non neutralisee');
      assert.match(csvText, /'=CMD/, 'Le prefixe apostrophe doit neutraliser =CMD');

      // Verification --keep : un ancien .enc doit etre conserve
      const keepEnc = path.join(outCardsDir, 'keep-legacy.enc');
      fs.writeFileSync(keepEnc, new Uint8Array([1, 2, 3, 4]));
      execFileSync(
        process.execPath,
        [
          BUILD_CARDS_PATH,
          '--input',
          inputJson,
          '--out-dir',
          outCardsDir,
          '--md',
          mdPath,
          '--csv',
          csvPath,
          '--keep',
        ],
        { stdio: 'pipe' },
      );
      assert.equal(fs.existsSync(keepEnc), true, 'Option --keep doit preserver les anciens .enc');
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('public/index.html & public/carte.html - Favicon VOUH S1, mode #c= et 1 Pierre dediee', () => {
  it('public/index.html et public/carte.html utilisent le favicon officiel VOUH S1', () => {
    const indexHtml = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
    const carteHtml = fs.readFileSync(path.join(PUBLIC_DIR, 'carte.html'), 'utf8');
    assertHasVouhS1Favicon(indexHtml, 'public/index.html');
    assertHasVouhS1Favicon(carteHtml, 'public/carte.html');
  });

  it('carte.html et carte-speciale.js supportent le mode chiffre #c=... avec 1 seule Pierre et export PNG', () => {
    const carteHtml = fs.readFileSync(path.join(PUBLIC_DIR, 'carte.html'), 'utf8');
    assert.match(carteHtml, /<script[^>]*src=["']\.\/js\/carte-speciale\.js["']/, 'carte.html doit charger carte-speciale.js');

    const carteJs = fs.readFileSync(path.join(JS_DIR, 'carte-speciale.js'), 'utf8');
    assert.match(carteJs, /crypto\.mjs/, 'carte-speciale.js doit importer crypto.mjs');
    assert.match(carteJs, /parseFragmentLink/, 'carte-speciale.js doit parser #c=<id>.<cle>');
    assert.match(carteJs, /decryptCardPayload/, 'carte-speciale.js doit dechiffrer la carte avec decryptCardPayload');
    assert.match(carteJs, /card-themes-2027\.js/, 'carte-speciale.js doit utiliser CARD_THEMES_2027');
    assert.match(carteJs, /cards\//, 'carte-speciale.js doit charger le .enc depuis ./cards/<id>.enc');
    assert.match(carteJs, /downloadCardAsPng|toBlob/, 'carte-speciale.js doit conserver l export PNG');
  });
});

describe('Securite & Zero fuite PII dans public/', () => {
  it('aucun prenom ou surnom prive n apparait dans public/ (.js, .mjs, .css, .html) ni dans les noms vip/ ou cards/', () => {
    const codeFiles = collectFilesRecursive(PUBLIC_DIR, (fp) =>
      /\.(js|mjs|css|html)$/i.test(fp),
    );
    assert.ok(codeFiles.length > 0, 'Des fichiers publics doivent etre audites');

    for (const filePath of codeFiles) {
      const normalizedContent = normalizeNoAccents(fs.readFileSync(filePath, 'utf8'));
      const rel = path.relative(ROOT_DIR, filePath);
      for (const rawName of FORBIDDEN_PII_NAMES) {
        const needle = normalizeNoAccents(rawName);
        const wordRe = new RegExp(`\\b${needle}\\b`, 'i');
        assert.equal(
          wordRe.test(normalizedContent),
          false,
          `Fuite PII detectee (${rawName}) dans ${rel}`,
        );
      }
    }

    const assetAndCardFiles = [
      ...collectFilesRecursive(ASSETS_VIP_DIR),
      ...collectFilesRecursive(CARDS_DIR),
    ];
    for (const assetPath of assetAndCardFiles) {
      const fileNameNorm = normalizeNoAccents(path.basename(assetPath));
      const rel = path.relative(ROOT_DIR, assetPath);
      for (const rawName of FORBIDDEN_PII_NAMES) {
        const needle = normalizeNoAccents(rawName);
        assert.equal(
          fileNameNorm.includes(needle),
          false,
          `Fuite PII detectee dans le nom de fichier (${rawName}) : ${rel}`,
        );
      }
      if (assetPath.startsWith(CARDS_DIR)) {
        assert.match(
          path.basename(assetPath),
          /^[A-Za-z0-9_-]+\.enc$/,
          `Fichier non anonyme ou non .enc dans public/cards/: ${rel}`,
        );
      }
    }
  });
});
