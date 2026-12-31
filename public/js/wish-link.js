/**
 * @file wish-link.js
 * @brief Systeme de voeux et cartes personnalisees sans serveur :
 *        - Encodage/decodage UTF-8 base64url strict apres # (zero injection, longueurs bornees),
 *        - 4 ambiances collector (aurore, or, neige, feu) + lien WhatsApp & copie presse-papiers,
 *        - Export vertical 1080x1920 PNG pret pour le statut WhatsApp.
 */

import qrcode from './vendor/qrcode.mjs';

export const WISH_THEMES = Object.freeze({
  aurore: Object.freeze({
    id: 'aurore',
    label: 'Aurore',
    bg0: '#040914',
    bg1: '#0a2534',
    bg2: '#134048',
    accent: '#6ff2d0',
    accent2: '#7bbcff',
    ink: '#f2faf8',
    muted: 'rgba(220, 245, 240, 0.78)',
    border: 'rgba(111, 242, 208, 0.45)',
    seal: '#38c7a8',
  }),
  or: Object.freeze({
    id: 'or',
    label: 'Or',
    bg0: '#0b0907',
    bg1: '#1d150c',
    bg2: '#332312',
    accent: '#ffd884',
    accent2: '#ff9d4a',
    ink: '#fff7e8',
    muted: 'rgba(248, 232, 202, 0.78)',
    border: 'rgba(255, 216, 132, 0.5)',
    seal: '#d6a244',
  }),
  neige: Object.freeze({
    id: 'neige',
    label: 'Neige',
    bg0: '#09111f',
    bg1: '#15253c',
    bg2: '#233b59',
    accent: '#e2efff',
    accent2: '#99c7ff',
    ink: '#f7fbff',
    muted: 'rgba(224, 236, 250, 0.8)',
    border: 'rgba(226, 239, 255, 0.45)',
    seal: '#a3c8f5',
  }),
  feu: Object.freeze({
    id: 'feu',
    label: 'Feu d’artifice',
    bg0: '#0a0712',
    bg1: '#230d1e',
    bg2: '#3a141c',
    accent: '#ffbe6b',
    accent2: '#ff647d',
    ink: '#fff4ef',
    muted: 'rgba(250, 224, 216, 0.8)',
    border: 'rgba(255, 190, 107, 0.48)',
    seal: '#eb6f52',
  }),
});

export const WISH_THEME_LIST = Object.freeze(Object.values(WISH_THEMES));

const MAX_NAME_LEN = 32;
const MAX_MSG_LEN = 220;

/**
 * @brief Nettoie un texte saisi pour affichage et encodage sur.
 * @param {unknown} value Valeur brute.
 * @param {number} maxLen Longueur maximale autorisee.
 * @return {string} Chaine propre bornee.
 */
export function sanitizeWishText(value, maxLen) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

/**
 * @brief Convertit une chaine UTF-8 en base64url sans padding.
 * @param {string} str Chaine UTF-8.
 * @return {string} Representation base64url.
 */
function utf8ToBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * @brief Decode une chaine base64url vers UTF-8.
 * @param {string} b64url Chaine base64url.
 * @return {string} Chaine UTF-8 decodee.
 */
function base64UrlToUtf8(b64url) {
  if (typeof b64url !== 'string' || !/^[A-Za-z0-9_-]{4,2048}$/.test(b64url)) {
    throw new Error('Invalid base64url payload');
  }
  const padLen = (4 - (b64url.length % 4)) % 4;
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/**
 * @brief Valide et normalise un objet voeu.
 * @param {unknown} raw Donnees brutes.
 * @return {{ to: string, from: string, msg: string, theme: string }|null} Voeu assaini ou null.
 */
export function normalizeWish(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const obj = /** @type {Record<string, unknown>} */ (raw);
  const to = sanitizeWishText(obj.to, MAX_NAME_LEN);
  const from = sanitizeWishText(obj.from, MAX_NAME_LEN);
  const msg = sanitizeWishText(obj.msg, MAX_MSG_LEN);
  const rawTheme = typeof obj.theme === 'string' ? obj.theme.toLowerCase() : 'or';
  const theme = Object.prototype.hasOwnProperty.call(WISH_THEMES, rawTheme) ? rawTheme : 'or';
  if (!to || !msg) return null;
  return { to, from: from || 'Un proche', msg, theme };
}

/**
 * @brief Encode un voeu en segment hash UTF-8 base64url (#v=...).
 * @param {{ to: string, from: string, msg: string, theme: string }} wish Donnees du voeu.
 * @return {string} Fragment d'URL complet commencant par #v=.
 */
export function encodeWishHash(wish) {
  const clean = normalizeWish(wish);
  if (!clean) throw new Error('Voeu incomplet');
  return `#v=${utf8ToBase64Url(JSON.stringify(clean))}`;
}

/**
 * @brief Decode un voeu depuis location.hash (#v=...).
 * @param {string} hash Fragment d'URL.
 * @return {{ to: string, from: string, msg: string, theme: string }|null} Voeu decode ou null.
 */
export function decodeWishFromHash(hash) {
  if (typeof hash !== 'string' || !hash.includes('v=')) return null;
  const match = hash.match(/[#&]v=([A-Za-z0-9_-]+)/);
  if (!match) return null;
  try {
    const json = base64UrlToUtf8(match[1]);
    return normalizeWish(JSON.parse(json));
  } catch {
    // Hash malforme ou tronque ignore proprement.
    return null;
  }
}

/**
 * @brief Construit l'URL complete partageable (sans serveur) et le lien WhatsApp.
 * @param {{ to: string, from: string, msg: string, theme: string }} wish Donnees du voeu.
 * @param {string} [baseUrl] URL de base du site.
 * @return {{ url: string, whatsappUrl: string }} Liens prets a partager.
 */
export function buildWishShareLinks(wish, baseUrl) {
  const clean = normalizeWish(wish);
  if (!clean) return { url: '', whatsappUrl: '' };
  const origin = baseUrl || `${window.location.origin}${window.location.pathname}`;
  const url = `${origin}${encodeWishHash(clean)}`;
  const text = `${clean.from} t’a déposé une lanterne scellée sur le lac pour 2027 ✨\nOuvre-la ici : ${url}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
  return { url, whatsappUrl };
}

/**
 * @brief Decoupe un texte en lignes adaptees a une largeur maximale Canvas.
 * @param {CanvasRenderingContext2D} ctx Contexte Canvas 2D.
 * @param {string} text Paragraphe.
 * @param {number} maxWidth Largeur maximale.
 * @return {string[]} Lignes decoupees.
 */
function wrapText(ctx, text, maxWidth) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * @brief Rend l'ambiance artistique de la carte 1080x1920 sur un contexte Canvas 2D.
 * @param {CanvasRenderingContext2D} ctx Contexte cible.
 * @param {object} theme Palette WISH_THEMES.
 * @param {number} w Largeur canvas.
 * @param {number} h Hauteur canvas.
 */
function paintWishBackdrop(ctx, theme, w, h) {
  const bg = ctx.createLinearGradient(0, 0, w * 0.2, h);
  bg.addColorStop(0, theme.bg0);
  bg.addColorStop(0.55, theme.bg1);
  bg.addColorStop(1, theme.bg2);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Halo celeste
  const halo = ctx.createRadialGradient(w * 0.5, h * 0.26, 20, w * 0.5, h * 0.26, 540);
  halo.addColorStop(0, `${theme.accent}42`);
  halo.addColorStop(0.5, `${theme.accent2}18`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // Etoiles / neige / etincelles selon ambiance
  let seed = theme.id.charCodeAt(0) * 197 + 41;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 95; i += 1) {
    const x = rnd() * w;
    const y = rnd() * h * 0.72;
    const r = theme.id === 'neige' ? 2 + rnd() * 5.5 : 1 + rnd() * 2.8;
    ctx.fillStyle = i % 3 === 0 ? theme.accent : theme.ink;
    ctx.globalAlpha = 0.22 + rnd() * 0.58;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (theme.id === 'aurore') {
    for (let b = 0; b < 3; b += 1) {
      const g = ctx.createLinearGradient(0, 220 + b * 110, w, 520 + b * 90);
      g.addColorStop(0, 'rgba(111,242,208,0)');
      g.addColorStop(0.5, b % 2 === 0 ? 'rgba(111,242,208,0.18)' : 'rgba(123,188,255,0.15)');
      g.addColorStop(1, 'rgba(111,242,208,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, 280 + b * 95);
      ctx.bezierCurveTo(w * 0.3, 180 + b * 110, w * 0.7, 420 + b * 80, w, 250 + b * 110);
      ctx.lineTo(w, 420 + b * 95);
      ctx.bezierCurveTo(w * 0.65, 550 + b * 80, w * 0.3, 330 + b * 110, 0, 440 + b * 90);
      ctx.closePath();
      ctx.fill();
    }
  } else if (theme.id === 'feu') {
    for (const [fx, fy, rad] of [[280, 380, 150], [790, 320, 185], [540, 230, 120]]) {
      for (let k = 0; k < 28; k += 1) {
        const a = (k / 28) * Math.PI * 2;
        ctx.strokeStyle = k % 2 === 0 ? theme.accent : theme.accent2;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(fx + Math.cos(a) * 18, fy + Math.sin(a) * 18);
        ctx.lineTo(fx + Math.cos(a) * rad, fy + Math.sin(a) * rad);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  // Horizon de montagnes & lac miroir sombre en bas
  ctx.fillStyle = 'rgba(4, 8, 16, 0.72)';
  ctx.beginPath();
  ctx.moveTo(0, 1560);
  ctx.lineTo(180, 1450);
  ctx.lineTo(390, 1510);
  ctx.lineTo(590, 1405);
  ctx.lineTo(830, 1485);
  ctx.lineTo(w, 1435);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  const water = ctx.createLinearGradient(0, 1560, 0, h);
  water.addColorStop(0, '#07111e');
  water.addColorStop(1, '#02050a');
  ctx.fillStyle = water;
  ctx.fillRect(0, 1560, w, h - 1560);

  // Lanterne flottante et son reflet vertical brise
  const lx = w * 0.5;
  const ly = 1525;
  const lg = ctx.createRadialGradient(lx, ly, 6, lx, ly, 120);
  lg.addColorStop(0, 'rgba(255, 224, 152, 0.85)');
  lg.addColorStop(0.35, `${theme.accent}44`);
  lg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(lx, ly, 120, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffdda0';
  ctx.beginPath();
  ctx.roundRect(lx - 26, ly - 46, 52, 66, 12);
  ctx.fill();

  for (let i = 0; i < 20; i += 1) {
    const ry = 1574 + i * 16;
    const rw = (36 - i * 0.9) * (0.65 + rnd() * 0.6);
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = Math.max(0.05, 0.55 - i * 0.025);
    ctx.fillRect(lx - rw * 0.5 + Math.sin(i * 1.9) * 8, ry, rw, 5);
  }
  ctx.globalAlpha = 1;
}

/**
 * @brief Genere et telecharge la carte de voeux verticale 1080x1920 (statut WhatsApp).
 * @param {{ to: string, from: string, msg: string, theme: string }} wish Donnees du voeu.
 * @return {Promise<Blob|null>} Blob PNG genere.
 */
export async function exportWishCard1080x1920(wish) {
  const clean = normalizeWish(wish);
  if (!clean) return null;
  const theme = WISH_THEMES[clean.theme] || WISH_THEMES.or;
  const W = 1080;
  const H = 1920;
  const cvs = document.createElement('canvas');
  cvs.width = W;
  cvs.height = H;
  const ctx = cvs.getContext('2d');
  if (!ctx) return null;

  paintWishBackdrop(ctx, theme, W, H);

  // Double filet laiton editorial
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 56, W - 112, H - 112);
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(72, 72, W - 144, H - 144);
  ctx.globalAlpha = 1;

  // En-tete
  ctx.textAlign = 'center';
  ctx.fillStyle = theme.accent;
  ctx.font = '600 26px "JetBrains Mono", monospace';
  ctx.fillText('VEILLÉE AU LAC · 2027', W * 0.5, 190);

  // Destinataire
  ctx.fillStyle = theme.muted;
  ctx.font = '500 34px "DM Sans", sans-serif';
  ctx.fillText('Pour', W * 0.5, 450);

  ctx.fillStyle = theme.ink;
  ctx.font = '600 104px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(clean.to, W * 0.5, 560);

  // Filet central
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.5 - 90, 622);
  ctx.lineTo(W * 0.5 + 90, 622);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Message
  ctx.fillStyle = theme.ink;
  ctx.font = 'italic 500 54px "Cormorant Garamond", Georgia, serif';
  const lines = wrapText(ctx, `« ${clean.msg} »`, W - 210);
  const startY = Math.max(730, 860 - lines.length * 36);
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, W * 0.5, startY + idx * 78);
  });

  // Signature
  const sigY = Math.min(1260, startY + lines.length * 78 + 110);
  ctx.fillStyle = theme.accent;
  ctx.font = '500 32px "DM Sans", sans-serif';
  ctx.fillText(`De la part de ${clean.from}`, W * 0.5, sigY);

  ctx.fillStyle = theme.muted;
  ctx.font = '500 24px "JetBrains Mono", monospace';
  ctx.fillText('BONNE ANNÉE 2027 · MEILLEURS VŒUX', W * 0.5, 1345);

  // Sceau QR code scannable pour ouvrir et telecharger directement la carte
  try {
    const shareUrl = buildWishShareLinks(clean).url;
    const qr = qrcode(0, 'M');
    qr.addData(shareUrl);
    qr.make();
    const n = qr.getModuleCount();
    const box = 216;
    const qx = (W - box) * 0.5;
    const qy = 1435;
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.roundRect(qx - 18, qy - 18, box + 36, box + 36, 24);
    ctx.fill();
    const cell = box / n;
    ctx.fillStyle = '#0e1624';
    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(qx + c * cell, qy + r * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
    ctx.fillStyle = theme.muted;
    ctx.font = '500 22px "DM Sans", sans-serif';
    ctx.fillText('Scanne pour ouvrir & télécharger ta carte', W * 0.5, 1712);
  } catch {
    // Fallback silencieux si QR indisponible
  }

  const blob = await new Promise((resolve) => cvs.toBlob(resolve, 'image/png'));
  if (blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const safeSlug = clean.to.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'voeu';
    a.download = `voeu-2027-${safeSlug}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  return blob;
}

/**
 * @brief Genere un QR code scannable en dataURL PNG hors-ligne (MIT qrcode.mjs).
 * @param {string} url URL encodee dans le QR code.
 * @param {number} [sizePx] Taille souhaitee en pixels.
 * @return {string} Data URL PNG du QR code.
 */
export function renderQrDataUrl(url, sizePx = 156) {
  const qr = qrcode(0, 'M');
  qr.addData(String(url || 'https://site-nouvel-an-2026-sooty.vercel.app/'));
  qr.make();
  const count = qr.getModuleCount();
  const cell = Math.max(2, Math.floor(sizePx / (count + 4)));
  const total = cell * (count + 4);
  const cvs = document.createElement('canvas');
  cvs.width = total;
  cvs.height = total;
  const ctx = cvs.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, total, total);
  ctx.fillStyle = '#0e1624';
  for (let r = 0; r < count; r += 1) {
    for (let c = 0; c < count; c += 1) {
      if (qr.isDark(r, c)) {
        ctx.fillRect((c + 2) * cell, (r + 2) * cell, cell, cell);
      }
    }
  }
  return cvs.toDataURL('image/png');
}
