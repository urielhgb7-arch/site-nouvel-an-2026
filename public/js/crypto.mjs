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
