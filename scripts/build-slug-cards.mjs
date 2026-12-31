#!/usr/bin/env node
/**
 * @file build-slug-cards.mjs
 * @brief Compilateur hors-ligne des liens personnels /<prenom> proteges par code secret
 *        (PBKDF2-SHA256 310000 iter -> AES-256-GCM, nom de fichier anonyme p-<sha256>.enc).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALLOWED_STYLES,
  computeSlugFileId,
  encryptCardWithPasscode,
  generateReadablePasscode,
  normalizeSlug,
} from '../public/js/crypto.mjs';
import { escapeCsvCell } from './build-cards.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_BASE_URL = 'https://site-nouvel-an-2026-sooty.vercel.app';
const ALLOWED_STYLE_SET = new Set(ALLOWED_STYLES);

const DEFAULT_SLUG_BY_ID = Object.freeze({
  'card-01': 'exau',
  'card-02': 'ade',
  'card-03': 'mela',
  'card-04': 'berenice',
  'card-05': 'unedy',
  'card-06': 'marion',
  'card-07': 'mariano',
  'card-08': 'adler',
  'card-09': 'samuel',
});

/**
 * @brief Analyse les arguments CLI de build-slug-cards.mjs.
 * @param {string[]} argv Arguments CLI.
 * @return {{input: string, outDir: string, md: string, csv: string, codes: string, baseUrl: string, keepCodes: boolean, cleanLegacy: boolean}} Options resolues.
 */
export function parseSlugBuildArgs(argv) {
  const opts = {
    input: path.join(ROOT_DIR, 'cartes-2027.json'),
    outDir: path.join(ROOT_DIR, 'public', 'cards'),
    md: path.join(ROOT_DIR, 'LIENS.md'),
    csv: path.join(ROOT_DIR, 'liens.csv'),
    codes: path.join(ROOT_DIR, '.slug-codes.json'),
    baseUrl: DEFAULT_BASE_URL,
    keepCodes: false,
    cleanLegacy: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === '--keep-codes') { opts.keepCodes = true; continue; }
    if (flag === '--clean-legacy') { opts.cleanLegacy = true; continue; }
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) continue;
    if (flag === '--input') opts.input = path.resolve(next);
    if (flag === '--out-dir') opts.outDir = path.resolve(next);
    if (flag === '--md') opts.md = path.resolve(next);
    if (flag === '--csv') opts.csv = path.resolve(next);
    if (flag === '--codes') opts.codes = path.resolve(next);
    if (flag === '--base-url') opts.baseUrl = next;
    i += 1;
  }
  return opts;
}

function resolveSlug(rawCard) {
  if (rawCard.slug) return normalizeSlug(rawCard.slug);
  if (rawCard.id && Object.hasOwn(DEFAULT_SLUG_BY_ID, rawCard.id)) {
    return DEFAULT_SLUG_BY_ID[rawCard.id];
  }
  const firstWord = String(rawCard.recipient || '').split(/[·,]/)[0].trim();
  return normalizeSlug(firstWord);
}

function loadSavedCodes(codesPath, enabled) {
  if (!enabled || !fs.existsSync(codesPath)) return {};
  const parsed = JSON.parse(fs.readFileSync(codesPath, 'utf8'));
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
}

function cleanSlugEncFiles(outDir, cleanLegacy) {
  if (!fs.existsSync(outDir)) return;
  for (const entry of fs.readdirSync(outDir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.enc')) continue;
    if (cleanLegacy || entry.name.startsWith('p-')) {
      fs.unlinkSync(path.join(outDir, entry.name));
    }
  }
}

function writeOutputs(records, opts) {
  const mdLines = [
    '# Liens Personnels 2027 (URL /<prenom> + Code Secret)',
    '',
    '> Fichier prive ignore par Git et Vercel. Aucun prenom ni cle n est present dans le code public.',
    '',
    '| Destinataire | Lien personnel | Code secret | Fichier anonyme |',
    '| :--- | :--- | :--- | :--- |',
  ];
  const csvRows = ['destinataire,slug,lien,code_secret,style,fichier_enc'];

  for (const r of records) {
    mdLines.push(`| ${r.recipient} | ${r.link} | \`${r.passcode}\` | \`${r.slugId}.enc\` |`);
    csvRows.push([
      escapeCsvCell(r.recipient),
      escapeCsvCell(r.slug),
      escapeCsvCell(r.link),
      escapeCsvCell(r.passcode),
      escapeCsvCell(r.style),
      escapeCsvCell(`${r.slugId}.enc`),
    ].join(','));
  }

  fs.mkdirSync(path.dirname(opts.md), { recursive: true });
  fs.writeFileSync(opts.md, `${mdLines.join('\n')}\n`, { encoding: 'utf8', mode: 0o600 });

  fs.mkdirSync(path.dirname(opts.csv), { recursive: true });
  fs.writeFileSync(opts.csv, `${csvRows.join('\n')}\n`, { encoding: 'utf8', mode: 0o600 });

  const codesMap = {};
  for (const r of records) codesMap[r.slug] = r.passcode;
  fs.mkdirSync(path.dirname(opts.codes), { recursive: true });
  fs.writeFileSync(opts.codes, `${JSON.stringify(codesMap, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
}

/**
 * @brief Compile les cartes personnelles /<prenom> en enveloppes v2 (PBKDF2 -> AES-256-GCM).
 * @param {string[]} argv Arguments CLI.
 * @return {Promise<Array<{slug: string, slugId: string, passcode: string, recipient: string, style: string, link: string}>>}
 */
export async function buildSlugCards(argv = process.argv.slice(2)) {
  const opts = parseSlugBuildArgs(argv);
  const rawList = JSON.parse(fs.readFileSync(opts.input, 'utf8'));
  if (!Array.isArray(rawList) || rawList.length === 0) {
    throw new Error('Le fichier source doit contenir un tableau JSON non vide');
  }

  fs.mkdirSync(opts.outDir, { recursive: true });
  cleanSlugEncFiles(opts.outDir, opts.cleanLegacy);
  const savedCodes = loadSavedCodes(opts.codes, opts.keepCodes);
  const base = opts.baseUrl.replace(/\/+$/, '');
  const seen = new Set();
  const records = [];

  for (let i = 0; i < rawList.length; i += 1) {
    const raw = rawList[i];
    const style = String(raw.style || 'unedy-emeraude').trim();
    if (!ALLOWED_STYLE_SET.has(style)) {
      throw new Error(`Style inconnu (${style}) a l index ${i}`);
    }
    const slug = resolveSlug(raw);
    if (!slug || seen.has(slug)) {
      throw new Error(`Slug invalide ou duplique : ${slug || '(vide)'}`);
    }
    seen.add(slug);

    const slugId = await computeSlugFileId(slug);
    const passcode = (typeof savedCodes[slug] === 'string' && savedCodes[slug].length >= 8)
      ? savedCodes[slug]
      : generateReadablePasscode();
    const payload = {
      style,
      recipient: String(raw.recipient || 'Pour toi').trim(),
      kicker: raw.kicker ? String(raw.kicker).trim() : undefined,
      title: String(raw.title || 'Bonne annee 2027').trim(),
      message: String(raw.message || raw.body || '').trim(),
      signature: raw.signature ? String(raw.signature).trim() : undefined,
      chapters: Array.isArray(raw.chapters) ? raw.chapters : undefined,
    };

    const encBytes = await encryptCardWithPasscode(payload, slugId, passcode);
    fs.writeFileSync(path.join(opts.outDir, `${slugId}.enc`), encBytes);
    records.push({
      slug,
      slugId,
      passcode,
      recipient: payload.recipient,
      style,
      link: `${base}/${slug}`,
    });
  }

  writeOutputs(records, opts);
  return records;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  buildSlugCards().then((recs) => {
    console.log(`OK: ${recs.length} carte(s) /<prenom> chiffree(s) (PBKDF2-SHA256 + AES-256-GCM).`);
  }).catch((err) => {
    console.error(`Erreur build-slug-cards: ${err.message}`);
    process.exit(1);
  });
}
