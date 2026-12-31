#!/usr/bin/env node
/**
 * @file build-v3-links.mjs
 * @brief Genere les liens directs 1 clic /<prenom>#<16car> sans code a taper
 *        (HKDF-SHA256 96 bits -> AES-256-GCM, fichiers anonymes p-<sha256>.enc).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALLOWED_STYLES,
  computeSlugFileId,
  encryptCardV3,
  generateShortToken,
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
 * @brief Genere les 9 liens personnels /<prenom>#<jeton16> et les enveloppes .enc v3.
 * @return {Promise<Array<{slug: string, slugId: string, token: string, recipient: string, link: string}>>}
 */
export async function buildV3Links() {
  const inputPath = path.join(ROOT_DIR, 'cartes-2027.json');
  const outDir = path.join(ROOT_DIR, 'public', 'cards');
  const mdPath = path.join(ROOT_DIR, 'LIENS.md');
  const csvPath = path.join(ROOT_DIR, 'liens.csv');
  const rawList = JSON.parse(fs.readFileSync(inputPath, 'utf8'));

  fs.mkdirSync(outDir, { recursive: true });
  const records = [];

  for (const raw of rawList) {
    const style = String(raw.style || 'unedy-emeraude').trim();
    if (!ALLOWED_STYLE_SET.has(style)) throw new Error(`Style inconnu : ${style}`);
    const slug = raw.slug
      ? normalizeSlug(raw.slug)
      : (DEFAULT_SLUG_BY_ID[raw.id] || normalizeSlug(String(raw.recipient || '').split(/[·,]/)[0]));
    const slugId = await computeSlugFileId(slug);
    const token = generateShortToken();
    const payload = {
      style,
      recipient: String(raw.recipient || 'Pour toi').trim(),
      kicker: raw.kicker ? String(raw.kicker).trim() : undefined,
      title: String(raw.title || 'Bonne annee 2027').trim(),
      message: String(raw.message || raw.body || '').trim(),
      signature: raw.signature ? String(raw.signature).trim() : undefined,
      chapters: Array.isArray(raw.chapters) ? raw.chapters : undefined,
    };
    const enc = await encryptCardV3(payload, slugId, token);
    fs.writeFileSync(path.join(outDir, `${slugId}.enc`), enc);
    records.push({
      slug,
      slugId,
      token,
      recipient: payload.recipient,
      style,
      link: `${DEFAULT_BASE_URL}/${slug}#${token}`,
    });
  }

  const mdLines = [
    '# Liens Personnels 2027 (1 clic /<prenom>#<cle> · ZERO code a taper)',
    '',
    '> Fichier prive ignore par Git et Vercel. Le jeton apres # n est jamais envoye au serveur.',
    '',
    '| Destinataire | Lien direct 1 clic | Fichier anonyme |',
    '| :--- | :--- | :--- |',
    ...records.map((r) => `| ${r.recipient} | ${r.link} | \`${r.slugId}.enc\` |`),
  ];
  const csvRows = [
    'destinataire,slug,lien,style,fichier_enc',
    ...records.map((r) => [
      escapeCsvCell(r.recipient),
      escapeCsvCell(r.slug),
      escapeCsvCell(r.link),
      escapeCsvCell(r.style),
      escapeCsvCell(`${r.slugId}.enc`),
    ].join(',')),
  ];
  fs.writeFileSync(mdPath, `${mdLines.join('\n')}\n`, { encoding: 'utf8', mode: 0o600 });
  fs.writeFileSync(csvPath, `${csvRows.join('\n')}\n`, { encoding: 'utf8', mode: 0o600 });
  return records;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  buildV3Links().then((r) => console.log(`OK: ${r.length} lien(s) 1-clic v3 generes.`));
}
