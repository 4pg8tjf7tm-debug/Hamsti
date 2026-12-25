// Pelo: texturas de mechones que se repiten sin costura y se orientan con el cuerpo.
import { mulberry } from '../core/math.js';
const cache = new Map();
const SZ = 256, U = 128; // píxeles y unidades de la muestra
/** kind: short | long | curl. Devuelve un patrón neutro (luces y sombras) válido para cualquier color */
export function furPattern(ctx, kind) {
  let e = cache.get(kind); if (e) return e; const cv = document.createElement('canvas'); cv.width = cv.height = SZ; const c = cv.getContext('2d'); c.scale(SZ / U, SZ / U); c.lineCap = 'round'; const r = mulberry(kind.length * 7 + 3);
  const n = kind === 'long' ? 900 : kind === 'curl' ? 520 : 2100, L = kind === 'long' ? 14 : kind === 'curl' ? 8 : 5.2;
  for (let i = 0; i < n; i++) {
    const x = r() * U, y = r() * U, l = L * (0.55 + r() * 0.8), a = Math.PI + (r() - 0.5) * (kind === 'long' ? 0.5 : 0.62) + Math.sin(x * 0.098 + y * 0.049) * 0.16, dk = r() < 0.52, w = (kind === 'long' ? 0.95 : 0.62) * (0.6 + r() * 0.8), al = dk ? 0.03 + r() * 0.12 : 0.05 + r() * 0.16;
    c.strokeStyle = dk ? `rgba(52,20,4,${al})` : `rgba(255,246,226,${al})`; c.lineWidth = w; const dx = Math.cos(a) * l, dy = Math.sin(a) * l, b = (r() - 0.5) * l * 0.36;
    for (const ox of [-U, 0, U]) for (const oy of [-U, 0, U]) { const X = x + ox, Y = y + oy; if (X < -24 || X > U + 24 || Y < -24 || Y > U + 24) continue; c.beginPath(); if (kind === 'curl') c.arc(X, Y, l * 0.42, a, a + 3.6); else { c.moveTo(X, Y); c.quadraticCurveTo(X + dx * 0.5 - dy * 0.12, Y + dy * 0.5 + b, X + dx, Y + dy); } c.stroke(); }
  }
  e = { p: ctx.createPattern(cv, 'repeat'), k: U / SZ }; cache.set(kind, e); return e;
}
/** rellena un rectángulo con pelo orientado: (x,y) anclaje, a = dirección de avance del cuerpo */
export function furFill(ctx, kind, x, y, a, s, box, al = 1) { const e = furPattern(ctx, kind); e.p.setTransform(new DOMMatrix().translate(x, y).rotate((a * 180) / Math.PI).scale(e.k * s)); const g = ctx.globalAlpha; ctx.globalAlpha = g * al; ctx.fillStyle = e.p; ctx.fillRect(box[0], box[1], box[2], box[3]); ctx.globalAlpha = g; }
