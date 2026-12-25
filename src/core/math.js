// Utilidades matemáticas y azar determinista
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const smoothstep = (a, b, v) => smooth((v - a) / (b - a));
export const easeOutBack = (t, s = 1.7) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = (t) => Math.pow(clamp(t), 3);
export const bounceOut = (t) => {
  const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
};
/** progreso 0..1 de t dentro de [a,b] */
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const approach = (v, target, rate, dt) => v + (target - v) * (1 - Math.exp(-rate * dt));

/** Generador con semilla (mulberry32) */
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/** Azar criptográfico cuando existe: se usa en sorteos */
export function secureRandom() {
  const c = globalThis.crypto;
  if (c?.getRandomValues) { const b = new Uint32Array(1); c.getRandomValues(b); return b[0] / 4294967296; }
  return Math.random();
}
export const pick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length) % arr.length];
export const rand = (a, b, r = Math.random) => a + (b - a) * r();
export function weighted(list, weightFn, r = Math.random) {
  let total = 0; for (const x of list) total += Math.max(0, weightFn(x));
  if (total <= 0) return null;
  let k = r() * total;
  for (const x of list) { k -= Math.max(0, weightFn(x)); if (k <= 0) return x; }
  return list[list.length - 1];
}
export const uid = (p = 'id') => p + '_' + Date.now().toString(36) + '_' + Math.floor(secureRandom() * 1e9).toString(36);

// ---- color ----
export function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((c) => c + c).join(''); const n = parseInt(h, 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
export const rgb2hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
const mixCache = new Map();
export function mix(a, b, t) {
  const k = a + b + ((t * 100) | 0); let v = mixCache.get(k); if (v) return v;
  const A = hex2rgb(a), B = hex2rgb(b); v = rgb2hex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t));
  if (mixCache.size > 6000) mixCache.clear(); mixCache.set(k, v); return v;
}
export const light = (c, t) => mix(c, '#ffffff', t);
export const dark = (c, t) => mix(c, '#2a0a02', t);
export function alpha(c, a) { const [r, g, b] = hex2rgb(c); return `rgba(${r},${g},${b},${a})`; }
