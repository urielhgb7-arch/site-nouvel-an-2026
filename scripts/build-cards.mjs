#!/usr/bin/env node
/**
 * @file build-cards.mjs
 * @brief Compilateur hors-ligne des cartes privees 2027 :
 *        genere des fichiers .enc anonymes (AES-256-GCM), LIENS.md et liens.csv securise (mode 0600).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALLOWED_STYLES,
  base64UrlEncode,
  encryptCardPayload,
  generateCardId,
  generateKeyBytes,
} from '../public/js/crypto.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_BASE_URL = 'https://site-nouvel-an-2026-sooty.vercel.app';
const ALLOWED_STYLE_SET = new Set(ALLOWED_STYLES);

/**
 * @brief Echappe une cellule CSV selon RFC 4180 en neutralisant les formules (=, +, -, @, tab, cr).
 * @param {unknown} rawValue Valeur brute de cellule.
 * @return {string} Cellule CSV neutralisee et echappee.
 */
export function escapeCsvCell(rawValue) {
  const str = String(rawValue ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return /[",\r\n]/.test(neutralized)
    ? `"${neutralized.replace(/"/g, '""')}"`
    : neutralized;
}

/**
 * @brief Analyse les arguments CLI de build-cards.mjs.
 * @param {string[]} argv Liste des arguments (hors node et script).
 * @return {{input: string, outDir: string, md: string, csv: string, keys: string, baseUrl: string, keep: boolean}} Options resolues.
 */
export function parseBuildArgs(argv) {
  const opts = {
    input: path.join(ROOT_DIR, 'cartes.json'),
    outDir: path.join(ROOT_DIR, 'public', 'cards'),
    md: path.join(ROOT_DIR, 'LIENS.md'),
    csv: path.join(ROOT_DIR, 'liens.csv'),
    keys: '',
    baseUrl: DEFAULT_BASE_URL,
    keep: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === '--keep') {
      opts.keep = true;
      continue;
    }
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) continue;
    if (flag === '--input') opts.input = path.resolve(next);
    if (flag === '--out-dir') opts.outDir = path.resolve(next);
    if (flag === '--md') opts.md = path.resolve(next);
    if (flag === '--csv') opts.csv = path.resolve(next);
    if (flag === '--keys') opts.keys = path.resolve(next);
    if (flag === '--base-url') opts.baseUrl = next;
    i += 1;
  }
  return opts;
}

function cleanStaleEncFiles(outDir) {
  if (!fs.existsSync(outDir)) return;
  for (const entry of fs.readdirSync(outDir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.enc')) {
      fs.unlinkSync(path.join(outDir, entry.name));
    }
  }
}

function normalizeCardPayload(rawCard, index) {
  if (!rawCard || typeof rawCard !== 'object') {
    throw new Error(`Carte invalide a l'index ${index}`);
  }
  const style = String(rawCard.style || 'unedy-emeraude').trim();
  if (!ALLOWED_STYLE_SET.has(style)) {
    throw new Error(`Style inconnu (${style}) a l'index ${index}`);
  }
  return {
    style,
    recipient: String(rawCard.recipient || 'Pour toi').trim(),
    kicker: rawCard.kicker ? String(rawCard.kicker).trim() : undefined,
    title: String(rawCard.title || 'Bonne annee 2027').trim(),
    message: String(rawCard.message || rawCard.body || '').trim(),
    signature: rawCard.signature ? String(rawCard.signature).trim() : undefined,
    chapters: Array.isArray(rawCard.chapters) ? rawCard.chapters : undefined,
  };
}

function writePrivateOutputs(records, opts) {
  const mdLines = [
    '# Liens Prives Cartes 2027',
    '',
    '| Destinataire | Style | Card ID | Lien |',
    '| :--- | :--- | :--- | :--- |',
  ];
  const csvRows = ['destinataire,style,card_id,titre,lien'];

  for (const rec of records) {
    mdLines.push(`| ${rec.recipient} | ${rec.style} | ${rec.cardId} | ${rec.link} |`);
    csvRows.push([
      escapeCsvCell(rec.recipient),
      escapeCsvCell(rec.style),
      escapeCsvCell(rec.cardId),
      escapeCsvCell(rec.title),
      escapeCsvCell(rec.link),
    ].join(','));
  }

  fs.mkdirSync(path.dirname(opts.md), { recursive: true });
  fs.writeFileSync(opts.md, `${mdLines.join('\n')}\n`, { encoding: 'utf8', mode: 0o600 });

  fs.mkdirSync(path.dirname(opts.csv), { recursive: true });
  fs.writeFileSync(opts.csv, `${csvRows.join('\n')}\n`, { encoding: 'utf8', mode: 0o600 });

  if (opts.keys) {
    fs.mkdirSync(path.dirname(opts.keys), { recursive: true });
    fs.writeFileSync(opts.keys, JSON.stringify(records, null, 2), { encoding: 'utf8', mode: 0o600 });
  }
}

/**
 * @brief Compile un fichier JSON source de cartes privees en enveloppes .enc et manifestes prives.
 * @param {string[]} argv Arguments CLI.
 * @return {Promise<Array<{cardId: string, keyB64: string, style: string, recipient: string, title: string, link: string}>>} Enregistrements compiles.
 * @throws {Error} Si le fichier source ou un style est invalide.
 */
export async function buildPrivateCards(argv = process.argv.slice(2)) {
  const opts = parseBuildArgs(argv);
  const rawList = JSON.parse(fs.readFileSync(opts.input, 'utf8'));
  if (!Array.isArray(rawList)) {
    throw new Error('Le fichier source doit contenir un tableau JSON de cartes');
  }

  fs.mkdirSync(opts.outDir, { recursive: true });
  if (!opts.keep) {
    cleanStaleEncFiles(opts.outDir);
  }

  const base = opts.baseUrl.replace(/\/+$/, '');
  const records = [];
  for (let i = 0; i < rawList.length; i += 1) {
    const payload = normalizeCardPayload(rawList[i], i);
    const cardId = generateCardId();
    const keyBytes = generateKeyBytes();
    const keyB64 = base64UrlEncode(keyBytes);
    const encBytes = await encryptCardPayload(payload, cardId, keyBytes);

    fs.writeFileSync(path.join(opts.outDir, `${cardId}.enc`), encBytes);
    records.push({
      cardId,
      keyB64,
      style: payload.style,
      recipient: payload.recipient,
      title: payload.title,
      link: `${base}/carte#c=${cardId}.${keyB64}`,
    });
  }

  writePrivateOutputs(records, opts);
  return records;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  buildPrivateCards().then((recs) => {
    console.log(`OK: ${recs.length} carte(s) chiffree(s).`);
  }).catch((err) => {
    console.error(`Erreur build-cards: ${err.message}`);
    process.exit(1);
  });
}
