// Ciclo día-noche a partir de la hora LOCAL del dispositivo (zona horaria y horario de verano incluidos)
import { smoothstep, clamp } from '../core/math.js';
export const hourOf = (d) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
export function phaseOf(h) { return h >= 6 && h < 8.5 ? 'Amanecer' : h >= 8.5 && h < 18.5 ? 'Día' : h >= 18.5 && h < 21 ? 'Atardecer' : 'Noche'; }
/** 0 de día, 1 de noche cerrada */
export const nightness = (h) => { const a = smoothstep(19.5, 21.8, h), b = 1 - smoothstep(5.8, 7.6, h); return clamp(h > 12 ? a : b); };
/** Actividad natural de un hámster: alta de noche y en crepúsculos, baja a mediodía */
export function activity(h, chrono = 0) {
  h = (h + chrono * 0.8 + 24) % 24; const g = (m, s) => { let d = Math.abs(h - m); d = Math.min(d, 24 - d); return Math.exp(-(d * d) / (2 * s * s)); };
  return clamp(0.1 + 0.92 * g(21.8, 2.6) + 0.6 * g(1.6, 2.2) + 0.55 * g(5.8, 1.5) + 0.16 * g(12.5, 1.1));
}
