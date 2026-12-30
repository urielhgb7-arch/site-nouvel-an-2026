/** @file text-sampler.js @brief Echantillonnage deterministe RGBA et cache offscreen. */

import { PERF_LIMITS as PL } from './config.js';
import { clamp } from './timeline.js';

let cvs;
let ctx;

/** @brief PRNG Mulberry32 deterministe. @param {number} seed @return {function(): number} */
export function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @brief Echantillonne un buffer RGBA en points {x, y, lineIndex}. @param {Uint8ClampedArray} rgba @param {number} w @param {number} h @param {object} [o] @return {Array<object>} */
export function samplePointsFromPixels(rgba, w, h, o = {}) {
  if (!rgba || w <= 0 || h <= 0) return [];
  const step = Math.max(1, Math.floor(o.step ?? 3)); const thr = o.alphaThreshold ?? 128;
  const max = Math.max(1, Math.floor(o.maxPoints ?? 950)); const jit = o.jitter ?? 0;
  const rng = createRng(o.seed ?? 997); const rg = Array.isArray(o.lineRanges) ? o.lineRanges : [];
  const pts = [];
  for (let y = 0; y < h; y += step) {
    let li = 0;
    for (let r = 0; r < rg.length; r += 1) if (y >= rg[r].top && y <= rg[r].bottom) { li = r; break; }
    for (let x = 0; x < w; x += step) {
      if (rgba[(y * w + x) * 4 + 3] < thr) continue;
      pts.push({ x: jit > 0 ? clamp(x + (rng() - 0.5) * jit, 0, w - 0.01) : x, y: jit > 0 ? clamp(y + (rng() - 0.5) * jit, 0, h - 0.01) : y, lineIndex: li });
    }
  }
  for (let i = pts.length - 1; i > 0; i -= 1) { const k = Math.floor(rng() * (i + 1)); [pts[i], pts[k]] = [pts[k], pts[i]]; }
  if (pts.length > max) pts.length = max;
  return pts;
}

/** @brief Echantillonne un texte offscreen (1 fois/mot/resize). @param {string[]} lines @param {number} vw @param {number} vh @param {object} [o] @return {Array<object>} */
export function sampleTextTargets(lines, vw, vh, o = {}) {
  if (typeof document === 'undefined' || !lines?.length) return [];
  if (!cvs) { cvs = document.createElement('canvas'); ctx = cvs.getContext('2d', { willReadFrequently: true }); }
  if (!ctx) return [];
  const w = Math.max(200, Math.round(vw)); const h = Math.max(200, Math.round(vh));
  const mob = w < PL.mobileBreakpoint; const maxW = w * (o.maxW ?? (w <= 360 ? 0.78 : 0.74));
  cvs.width = w; cvs.height = h; ctx.clearRect(0, 0, w, h);
  let totH = 0;
  const lay = lines.map((txt, i) => {
    const f = o.fams?.[i] ?? o.fam ?? '"DM Sans",system-ui,sans-serif';
    let sz = o.sizes?.[i] ?? o.size; ctx.font = `700 ${sz}px ${f}`;
    const mw = ctx.measureText(txt).width; if (mw > maxW && mw > 0) sz = Math.floor(sz * (maxW / mw));
    sz = Math.max(o.min ?? 24, sz); const lh = sz * 1.24; totH += lh;
    return { txt, font: `700 ${sz}px ${f}`, lh };
  });
  let y = (o.cy ?? h * 0.43) - totH * 0.5; const ranges = [];
  ctx.fillStyle = '#FFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const l of lay) { ctx.font = l.font; ctx.fillText(l.txt, w * 0.5, y + l.lh * 0.5); ranges.push({ top: y, bottom: y + l.lh }); y += l.lh; }
  const step = o.step ?? (w <= 360 ? 2 : mob ? 3 : 4);
  const cap = mob ? PL.mobileMaxParticles : PL.desktopMaxParticles;
  return samplePointsFromPixels(ctx.getImageData(0, 0, w, h).data, w, h, {
    step, alphaThreshold: 135, maxPoints: Math.min(o.max ?? cap, cap), seed: o.seed ?? 997, jitter: step * 0.24, lineRanges: ranges,
  });
}
