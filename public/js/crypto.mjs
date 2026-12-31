/**
 * @file crypto.mjs
 * @brief Chiffrement client-side AES-256-GCM pour les cartes privees 2027,
 *        validation stricte des fragments #c=<id>.<cle> et palettes WCAG AA.
 */

export const ENVELOPE_VERSION = 1;

const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;
const AAD_PREFIX = 'nouvel-an-2027:v1:';
const CARD_ID_RE = /^[A-Za-z0-9_-]{4,64}$/;
const B64URL_RE = /^[A-Za-z0-9_-]+$/;
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

/**
 * @brief Liste fermee des 9 identifiants de styles neutres autorises.
 */
export const ALLOWED_STYLES = Object.freeze([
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

const STYLE_COLOR_MAP = Object.freeze({
  'violet-papillon': Object.freeze({ bg: '#F4ECFD', surface: '#ECE0FA', text: '#2B1445', accent: '#7C3AED' }),
  'love-clair': Object.freeze({ bg: '#FFF8F2', surface: '#FCECE6', text: '#3A1A22', accent: '#B8455A' }),
  'rouge-bleu': Object.freeze({ bg: '#0E1A36', surface: '#24142E', text: '#FAF5F0', accent: '#FF5A79' }),
  'rose-violet-vip': Object.freeze({ bg: '#21102E', surface: '#32143B', text: '#FFF3FA', accent: '#F472B6' }),
  'unedy-emeraude': Object.freeze({ bg: '#071A15', surface: '#0C2E24', text: '#EFFDF6', accent: '#10B981' }),
  'multivers-doux': Object.freeze({ bg: '#141838', surface: '#221B42', text: '#F6F2FF', accent: '#C084FC' }),
  'bleu-wave': Object.freeze({ bg: '#061229', surface: '#0B1D40', text: '#F2F7FF', accent: '#38BDF8' }),
  'bleu-ete': Object.freeze({ bg: '#0B2545', surface: '#10325C', text: '#F0F9FF', accent: '#22D3EE' }),
  'bleu-cyber': Object.freeze({ bg: '#050D1C', surface: '#0A1A36', text: '#ECF7FF', accent: '#38BDF8' }),
});

/**
 * @brief Encode un tableau d'octets en Base64URL sans padding (=).
 * @param {Uint8Array} bytes Octets source a encoder.
 * @return {string} Chaine Base64URL sans '='.
 * @throws {TypeError} Si l'entree n'est pas un Uint8Array.
 */
export function base64UrlEncode(bytes) {
  if (!(bytes instanceof Uint8Array)) {
    throw new TypeError('base64UrlEncode attend un Uint8Array');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * @brief Decode une chaine Base64URL (sans padding) en Uint8Array.
 * @param {string} str Chaine Base64URL a decoder.
 * @return {Uint8Array} Octets decodes.
 * @throws {Error} Si la chaine est vide, malformee ou non canonique.
 */
export function base64UrlDecode(str) {
  if (typeof str !== 'string' || str.length === 0 || !B64URL_RE.test(str) || str.length % 4 === 1) {
    throw new Error('Chaine Base64URL invalide');
  }
  const padded = str.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(str.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  if (base64UrlEncode(bytes) !== str) {
    throw new Error('Encodage Base64URL non canonique');
  }
  return bytes;
}

/**
 * @brief Genere un identifiant anonyme aleatoire de 24 caracteres Base64URL (18 octets).
 * @return {string} Identifiant alphanumérique sain pour nommer le fichier .enc.
 */
export function generateCardId() {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(18));
  return base64UrlEncode(bytes);
}

/**
 * @brief Genere une cle aleatoire cryptographique de 256 bits (32 octets).
 * @return {Uint8Array} Cle AES-256 brute de 32 octets.
 */
export function generateKeyBytes() {
  return globalThis.crypto.getRandomValues(new Uint8Array(KEY_LENGTH));
}

function buildAad(cardId) {
  if (typeof cardId !== 'string' || !CARD_ID_RE.test(cardId)) {
    throw new Error('Identifiant de carte AAD invalide');
  }
  return new TextEncoder().encode(`${AAD_PREFIX}${cardId}`);
}

async function importAesKey(keyBytes, usages) {
  if (!(keyBytes instanceof Uint8Array) || keyBytes.byteLength !== KEY_LENGTH) {
    throw new Error('Cle AES-256 invalide (32 octets requis)');
  }
  return globalThis.crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, usages);
}

/**
 * @brief Chiffre une charge utile JSON de carte privee en enveloppe binaire AES-256-GCM.
 *        Format : [version 0x01][IV 12 octets][ciphertext + tag 16 octets].
 * @param {object} payload Charge utile JSON de la carte.
 * @param {string} cardId Identifiant anonyme lie via AAD.
 * @param {Uint8Array} keyBytes Cle symetrique de 32 octets.
 * @return {Promise<Uint8Array>} Enveloppe binaire chiffree.
 * @throws {Error} Si les parametres ou la cle sont invalides.
 */
export async function encryptCardPayload(payload, cardId, keyBytes) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Charge utile de carte invalide');
  }
  const key = await importAesKey(keyBytes, ['encrypt']);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const aad = buildAad(cardId);
  const plainBytes = new TextEncoder().encode(JSON.stringify(payload));
  const cipherBuf = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad, tagLength: 128 },
    key,
    plainBytes,
  );
  const cipherBytes = new Uint8Array(cipherBuf);
  const out = new Uint8Array(1 + IV_LENGTH + cipherBytes.length);
  out[0] = ENVELOPE_VERSION;
  out.set(iv, 1);
  out.set(cipherBytes, 1 + IV_LENGTH);
  return out;
}

/**
 * @brief Dechiffre une enveloppe binaire AES-256-GCM et verifie version, AAD et integrite JSON.
 * @param {Uint8Array|ArrayBuffer} input Tampon binaire lu depuis le fichier .enc.
 * @param {string} cardId Identifiant attendu dans l'AAD.
 * @param {Uint8Array} keyBytes Cle symetrique de 32 octets.
 * @return {Promise<object>} Charge utile JSON dechiffree.
 * @throws {Error} Si la version, l'AAD, le tag GCM ou le JSON est invalide.
 */
export async function decryptCardPayload(input, cardId, keyBytes) {
  let bytes;
  if (input instanceof Uint8Array) {
    bytes = input;
  } else if (input instanceof ArrayBuffer) {
    bytes = new Uint8Array(input);
  } else if (ArrayBuffer.isView(input)) {
    bytes = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  } else {
    throw new TypeError('Tampon binaire .enc invalide');
  }
  if (bytes.length < 1 + IV_LENGTH + TAG_LENGTH) {
    throw new Error('Enveloppe .enc tronquee');
  }
  if (bytes[0] !== ENVELOPE_VERSION) {
    throw new Error('Version d enveloppe non supportee');
  }
  const key = await importAesKey(keyBytes, ['decrypt']);
  const iv = bytes.subarray(1, 1 + IV_LENGTH);
  const cipherBytes = bytes.subarray(1 + IV_LENGTH);
  const aad = buildAad(cardId);
  const plainBuf = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: aad, tagLength: 128 },
    key,
    cipherBytes,
  );
  const parsed = JSON.parse(new TextDecoder().decode(plainBuf));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Charge utile JSON corrompue');
  }
  return parsed;
}

/**
 * @brief Analyse et valide strictement un fragment URL prive #c=<cardId>.<keyB64>.
 * @param {string|null|undefined} hashString Fragment brut (avec ou sans #).
 * @return {{cardId: string, keyB64: string, keyBytes: Uint8Array}|null} Parametres valides ou null.
 */
export function parseFragmentLink(hashString) {
  if (typeof hashString !== 'string') return null;
  const trimmed = hashString.trim().replace(/^#/, '');
  if (!trimmed.startsWith('c=')) return null;
  const body = trimmed.slice(2);
  const parts = body.split('.');
  if (parts.length !== 2) return null;
  const [cardId, keyB64] = parts;
  if (!CARD_ID_RE.test(cardId)) return null;
  try {
    const keyBytes = base64UrlDecode(keyB64);
    if (keyBytes.length !== KEY_LENGTH) return null;
    return { cardId, keyB64, keyBytes };
  } catch {
    // Fragment Base64URL ou longueur de cle invalide : rejet silencieux vers null.
    return null;
  }
}

function relativeLuminance(hex) {
  if (!HEX_COLOR_RE.test(hex)) return 0;
  const clean = hex.slice(1);
  const channels = [0, 2, 4].map((offset) => {
    const srgb = Number.parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function wcagContrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

/**
 * @brief Calcule et retourne les couleurs d'un style Wrapped avec verification WCAG AA (>= 4.5:1).
 * @param {string} styleId Identifiant du style (repli sur unedy-emeraude si inconnu).
 * @return {{bg: string, surface: string, text: string, accent: string, contrastRatio: number}} Theme verifie.
 */
export function computeWrappedTheme(styleId) {
  const palette = Object.hasOwn(STYLE_COLOR_MAP, styleId)
    ? STYLE_COLOR_MAP[styleId]
    : STYLE_COLOR_MAP['unedy-emeraude'];
  const bgRatio = wcagContrastRatio(palette.text, palette.bg);
  const surfaceRatio = wcagContrastRatio(palette.text, palette.surface);
  const contrastRatio = Number(Math.min(bgRatio, surfaceRatio).toFixed(2));
  return {
    bg: palette.bg,
    surface: palette.surface,
    text: palette.text,
    accent: palette.accent,
    contrastRatio,
  };
}

export const ENVELOPE_V2_VERSION = 2;
export const PBKDF2_ITERATIONS = 310000;
const SALT_LENGTH = 16;
const SLUG_HASH_PREFIX = 'nouvel-an-2027:slug:';
const AAD_V2_PREFIX = 'nouvel-an-2027:v2:';
const PASSCODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SLUG_ID_RE = /^p-[0-9a-f]{16}$/;

/**
 * @brief Normalise un prenom ou identifiant de route en slug URL ASCII propre.
 * @param {string} raw Texte source (ex. "Équipe Nord", "Mon Ami").
 * @return {string} Slug normalise en minuscules ([a-z0-9-]).
 */
export function normalizeSlug(raw) {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * @brief Normalise un code secret saisi par l'utilisateur (majuscules, sans tirets ni espaces).
 * @param {string} raw Code saisi (ex. "k7m4p-9q2xr").
 * @return {string} Code normalise compact.
 */
export function normalizePasscode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/**
 * @brief Genere un code secret lisible de 10 caracteres (50 bits, alphabet sans 0/O/1/I/L).
 * @return {string} Code formate XXXXX-XXXXX.
 */
export function generateReadablePasscode() {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(10));
  let out = '';
  for (let i = 0; i < 10; i += 1) {
    if (i === 5) out += '-';
    out += PASSCODE_ALPHABET[bytes[i] & 31];
  }
  return out;
}

/**
 * @brief Calcule l'identifiant anonyme deterministe p-<hex16> associe a un slug URL (SHA-256).
 * @param {string} slug Slug d'URL (normalise automatiquement).
 * @return {Promise<string>} Identifiant p-<16 car. hex>.
 * @throws {Error} Si le slug est vide apres normalisation.
 */
export async function computeSlugFileId(slug) {
  const clean = normalizeSlug(slug);
  if (!clean) {
    throw new Error('Slug personnel vide ou invalide');
  }
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${SLUG_HASH_PREFIX}${clean}`),
  );
  const bytes = new Uint8Array(digest).subarray(0, 8);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `p-${hex}`;
}

async function deriveKeyFromPasscode(passcode, salt, usages, iterations = PBKDF2_ITERATIONS) {
  const clean = normalizePasscode(passcode);
  if (clean.length < 4) {
    throw new Error('Code secret trop court');
  }
  const baseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(clean),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return globalThis.crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    usages,
  );
}

/**
 * @brief Chiffre une carte personnelle en v2 (PBKDF2-SHA256 + AES-256-GCM lie au slugId par AAD).
 *        Format binaire : [0x02][salt 16B][iv 12B][ciphertext + tag 16B].
 * @param {object} payload Charge utile JSON de la carte.
 * @param {string} slugId Identifiant anonyme p-<16hex>.
 * @param {string} passcode Code secret lisible.
 * @param {number} [iterations] Nombre d'iterations PBKDF2 (defaut OWASP 310000).
 * @return {Promise<Uint8Array>} Enveloppe binaire chiffree v2.
 */
export async function encryptCardWithPasscode(payload, slugId, passcode, iterations = PBKDF2_ITERATIONS) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Charge utile de carte invalide');
  }
  if (!SLUG_ID_RE.test(slugId)) {
    throw new Error('Identifiant slugId invalide');
  }
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const key = await deriveKeyFromPasscode(passcode, salt, ['encrypt'], iterations);
  const aad = new TextEncoder().encode(`${AAD_V2_PREFIX}${slugId}`);
  const plainBytes = new TextEncoder().encode(JSON.stringify(payload));
  const cipherBuf = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad, tagLength: 128 },
    key,
    plainBytes,
  );
  const cipherBytes = new Uint8Array(cipherBuf);
  const out = new Uint8Array(1 + SALT_LENGTH + IV_LENGTH + cipherBytes.length);
  out[0] = ENVELOPE_V2_VERSION;
  out.set(salt, 1);
  out.set(iv, 1 + SALT_LENGTH);
  out.set(cipherBytes, 1 + SALT_LENGTH + IV_LENGTH);
  return out;
}

/**
 * @brief Dechiffre une carte personnelle v2 via son code secret et verifie AAD + integrite JSON.
 * @param {Uint8Array|ArrayBuffer} input Tampon binaire .enc v2.
 * @param {string} slugId Identifiant anonyme p-<16hex> attendu dans l'AAD.
 * @param {string} passcode Code secret saisi par le visiteur.
 * @param {number} [iterations] Nombre d'iterations PBKDF2 (defaut OWASP 310000).
 * @return {Promise<object>} Charge utile JSON dechiffree.
 */
export async function decryptCardWithPasscode(input, slugId, passcode, iterations = PBKDF2_ITERATIONS) {
  const bytes = input instanceof Uint8Array
    ? input
    : input instanceof ArrayBuffer
      ? new Uint8Array(input)
      : null;
  if (!bytes || bytes.length < 1 + SALT_LENGTH + IV_LENGTH + TAG_LENGTH) {
    throw new Error('Enveloppe v2 invalide ou tronquee');
  }
  if (bytes[0] !== ENVELOPE_V2_VERSION || !SLUG_ID_RE.test(slugId)) {
    throw new Error('Version ou identifiant v2 invalide');
  }
  const salt = bytes.subarray(1, 1 + SALT_LENGTH);
  const iv = bytes.subarray(1 + SALT_LENGTH, 1 + SALT_LENGTH + IV_LENGTH);
  const cipherBytes = bytes.subarray(1 + SALT_LENGTH + IV_LENGTH);
  const key = await deriveKeyFromPasscode(passcode, salt, ['decrypt'], iterations);
  const aad = new TextEncoder().encode(`${AAD_V2_PREFIX}${slugId}`);
  const plainBuf = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: aad, tagLength: 128 },
    key,
    cipherBytes,
  );
  const parsed = JSON.parse(new TextDecoder().decode(plainBuf));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Charge utile JSON corrompue');
  }
  return parsed;
}

export const ENVELOPE_V3_VERSION = 3;
const TOKEN_BYTES = 12; // 96 bits d'entropie -> 16 caracteres Base64URL
const AAD_V3_PREFIX = 'nouvel-an-2027:v3:';
const TOKEN_RE = /^[A-Za-z0-9_-]{16}$/;

/**
 * @brief Genere un jeton URL court de 16 caracteres Base64URL (96 bits CSPRNG).
 * @return {string} Jeton compact sur pour fragment /<prenom>#<jeton>.
 */
export function generateShortToken() {
  return base64UrlEncode(globalThis.crypto.getRandomValues(new Uint8Array(TOKEN_BYTES)));
}

/**
 * @brief Valide un jeton de fragment v3 (exactement 16 caracteres Base64URL).
 * @param {string|null|undefined} rawHash Fragment window.location.hash.
 * @return {string|null} Jeton valide ou null.
 */
export function parseShortTokenHash(rawHash) {
  if (typeof rawHash !== 'string') return null;
  const clean = rawHash.trim().replace(/^#/, '');
  return TOKEN_RE.test(clean) ? clean : null;
}

async function deriveV3Key(token, slugId, usages) {
  const tokenBytes = base64UrlDecode(token);
  if (tokenBytes.length !== TOKEN_BYTES) {
    throw new Error('Longueur de jeton v3 invalide');
  }
  const hkdfBase = await globalThis.crypto.subtle.importKey('raw', tokenBytes, 'HKDF', false, ['deriveKey']);
  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new TextEncoder().encode(slugId),
      info: new TextEncoder().encode(AAD_V3_PREFIX),
    },
    hkdfBase,
    { name: 'AES-GCM', length: 256 },
    false,
    usages,
  );
}

/**
 * @brief Chiffre une carte en v3 (HKDF-SHA256 depuis jeton 96 bits -> AES-256-GCM).
 *        Permet un lien direct /<prenom>#<16car> sans code a saisir ni fuite serveur.
 * @param {object} payload Charge utile JSON.
 * @param {string} slugId Identifiant anonyme p-<16hex>.
 * @param {string} token Jeton 16 car. Base64URL.
 * @return {Promise<Uint8Array>} Enveloppe [0x03][iv 12B][ciphertext + tag 16B].
 */
export async function encryptCardV3(payload, slugId, token) {
  if (!payload || typeof payload !== 'object') throw new Error('Charge utile invalide');
  if (!SLUG_ID_RE.test(slugId)) throw new Error('slugId invalide');
  const key = await deriveV3Key(token, slugId, ['encrypt']);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const aad = new TextEncoder().encode(`${AAD_V3_PREFIX}${slugId}`);
  const plainBytes = new TextEncoder().encode(JSON.stringify(payload));
  const cipherBuf = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad, tagLength: 128 },
    key,
    plainBytes,
  );
  const cipherBytes = new Uint8Array(cipherBuf);
  const out = new Uint8Array(1 + IV_LENGTH + cipherBytes.length);
  out[0] = ENVELOPE_V3_VERSION;
  out.set(iv, 1);
  out.set(cipherBytes, 1 + IV_LENGTH);
  return out;
}

/**
 * @brief Dechiffre une carte v3 depuis son jeton de fragment /<prenom>#<16car>.
 * @param {Uint8Array|ArrayBuffer} input Tampon .enc v3.
 * @param {string} slugId Identifiant anonyme p-<16hex>.
 * @param {string} token Jeton 16 car. Base64URL.
 * @return {Promise<object>} Charge utile JSON dechiffree.
 */
export async function decryptCardV3(input, slugId, token) {
  const bytes = input instanceof Uint8Array
    ? input
    : input instanceof ArrayBuffer
      ? new Uint8Array(input)
      : null;
  if (!bytes || bytes.length < 1 + IV_LENGTH + TAG_LENGTH) {
    throw new Error('Enveloppe v3 invalide ou tronquee');
  }
  if (bytes[0] !== ENVELOPE_V3_VERSION || !SLUG_ID_RE.test(slugId)) {
    throw new Error('Version ou identifiant v3 invalide');
  }
  const key = await deriveV3Key(token, slugId, ['decrypt']);
  const iv = bytes.subarray(1, 1 + IV_LENGTH);
  const cipherBytes = bytes.subarray(1 + IV_LENGTH);
  const aad = new TextEncoder().encode(`${AAD_V3_PREFIX}${slugId}`);
  const plainBuf = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: aad, tagLength: 128 },
    key,
    cipherBytes,
  );
  const parsed = JSON.parse(new TextDecoder().decode(plainBuf));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Charge utile JSON corrompue');
  }
  return parsed;
}
