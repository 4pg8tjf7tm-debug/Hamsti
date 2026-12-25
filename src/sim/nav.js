// Navegación por el suelo de la jaula. El plano es (x, z): z es la profundidad real (0 = cristal, 1 = fondo) medida en ZW unidades.
// Cada mueble ocupa una huella; la ruta la rodea por delante o por detrás, nunca la atraviesa. Para entrar en una casa o una rueda se pasa por su boca.
import { ITEM } from '../data/items.js';
import { clamp } from '../core/math.js';
import { shapeOf } from '../data/shapes.js';
export const ZW = 420, XMIN = 84, ZMIN = 0.045, ZMAX = 0.93;
const OPEN = new Set(['forage']); // se pisa sin más
export const DOOR = { house_card: 20, house_igloo: 30 };
/** huella de un objeto en el suelo, o null si no estorba */
export function footprint(it) {
  const d = ITEM[it.id]; if (!it.on || it.x == null || OPEN.has(it.id) || !['floor', 'loose', 'robot'].includes(d.mount)) return null;
  const z = d.mount === 'loose' ? it.z ?? d.z : d.z, dz = shapeOf(it.id).dz, hw = (d.w / 2) * (d.cat === 'rueda' ? 0.8 : d.cat === 'deco' ? 0.8 : 0.92); if (shapeOf(it.id).soft) return null; return { it, d, x0: it.x - hw, x1: it.x + hw, z0: z - dz, z1: z + dz };
}
/** huellas infladas con el cuerpo del hámster. `me`: quien camina; los demás hámsteres también ocupan sitio */
export function obstacles(cage, k = 1.3, skip = null, me = null) {
  const out = [], rx = 46 * k, rz = 0.075; for (const it of cage.home.items) { if (it.uid === skip) continue; const f = footprint(it); if (!f) continue; if (ITEM[it.id].mount === 'loose' && it.y != null && -it.y - cage.ter.at(it.x, it.z) > 220) continue; out.push({ ...f, X0: f.x0 - rx, X1: f.x1 + rx, Z0: f.z0 - rz, Z1: f.z1 + rz }); }
  for (const g of cage.plats()) { if (g.from !== 'g') continue; const m = g.rx + (g.x1 - g.rx) * 0.55, a = Math.min(g.rx, m), b = Math.max(g.rx, m); out.push({ ramp: true, x0: a, x1: b, z0: 0.2, z1: 0.6, X0: a - 40, X1: b + 30, Z0: 0.14, Z1: 0.68 }); }
  if (me) for (const o of cage.actors) { if (o === me || o.level !== 'g' || o.inside || o.mode !== 'auto' || o.v > 40) continue; const w = 40 * o.k; out.push({ ham: o, x0: o.x - w, x1: o.x + w, z0: o.z - 0.05, z1: o.z + 0.05, X0: o.x - w - rx, X1: o.x + w + rx, Z0: o.z - 0.05 - rz, Z1: o.z + 0.05 + rz }); }
  return out;
}
export const inBox = (o, x, z, m = 0) => x > o.X0 + m && x < o.X1 - m && z > o.Z0 + m / ZW && z < o.Z1 - m / ZW;
export const inCore = (o, x, z) => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1;
/** ¿corta el segmento a la caja (encogida un pelo para poder bordearla)? */
function hits(o, ax, az, bx, bz) {
  let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az; for (const [p, d, lo, hi] of [[ax, dx, o.X0 + 1.5, o.X1 - 1.5], [az, dz, o.Z0 + 0.004, o.Z1 - 0.004]]) { if (Math.abs(d) < 1e-9) { if (p <= lo || p >= hi) return false; } else { let a = (lo - p) / d, b = (hi - p) / d; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 >= t1) return false; } } return true;
}
/** boca por la que se entra o se sale de un mueble */
function mouthOf(o, x, z, from, W) {
  const d = o.d; if (d?.cat === 'tunel') { const s = Math.sign((from ?? x) - o.it.x) || 1; return [clamp(o.it.x + s * (d.w / 2 + 74), XMIN, W - XMIN), d.z]; }
  if (d?.cat === 'refugio') return [clamp(o.it.x + (DOOR[o.it.id] || 0) - 8, XMIN, W - XMIN), Math.max(ZMIN, o.Z0 - 0.01)];
  const front = Math.max(ZMIN, o.Z0 - 0.006); return z > (o.z0 + o.z1) / 2 && o.Z1 < ZMAX - 0.02 && d?.cat !== 'rueda' ? [clamp(x, XMIN, W - XMIN), o.Z1 + 0.006] : [clamp(x, XMIN, W - XMIN), front];
}
/**
 * Ruta de (x,z) a (tx,tz). `tgt`: objeto en el que está permitido meterse.
 * Devuelve la lista de puntos (sin el inicial); el último es el destino alcanzable más próximo.
 */
export function route(cage, x, z, tx, tz, { tgt = null, k = 1.3, me = null } = {}) {
  const W = cage.W;
  tx = clamp(tx, XMIN, W - XMIN); tz = clamp(tz, ZMIN, ZMAX); const obs = obstacles(cage, k, null, me), pre = [], post = []; let sx = x, sz = z, ex = tx, ez = tz;
  const a = obs.find((o) => inCore(o, x, z)), b = obs.find((o) => inCore(o, tx, tz)); if (a && a === b) return [[tx, tz]];
  if (a && !a.ramp && !a.ham) { const m = mouthOf(a, x, z, tx, W); pre.push(m); [sx, sz] = m; }
  if (b && !b.ramp) { const m = mouthOf(b, tx, tz, sx, W); if (b.it && b.it.uid === tgt) { post.push([tx, tz]); [ex, ez] = m; } else { [ex, ez] = m; } }
  // si el destino cae en el margen de un mueble (no dentro), se admite: está pegado a él
  const loose = obs.filter((o) => !inBox(o, sx, sz, 2) && !inBox(o, ex, ez, 2)); const free = (ax, az, bx, bz) => { for (const o of loose) if (hits(o, ax, az, bx, bz)) return false; for (const o of obs) if (!loose.includes(o) && hits({ X0: o.x0, X1: o.x1, Z0: o.z0, Z1: o.z1 }, ax, az, bx, bz)) return false; return true; };
  const done = (mid) => [...pre, ...mid, [ex, ez], ...post]; if (free(sx, sz, ex, ez)) return done([]);
  const N = [[sx, sz], [ex, ez]]; for (const o of obs) for (const px of [o.X0 - 1, o.X1 + 1]) for (const pz of [o.Z0 - 0.003, o.Z1 + 0.003]) if (px >= XMIN - 20 && px <= W - XMIN + 20 && pz >= ZMIN - 0.02 && pz <= ZMAX + 0.02 && !obs.some((q) => q !== o && inBox(q, px, pz, 2))) N.push([px, pz]);
  const n = N.length, D = new Float64Array(n).fill(1e12), prev = new Int16Array(n).fill(-1), seen = new Uint8Array(n); D[0] = 0; for (let it = 0; it < n; it++) { let u = -1, bd = 1e12; for (let i = 0; i < n; i++) if (!seen[i] && D[i] < bd) { bd = D[i]; u = i; } if (u < 0) break; if (u === 1) break; seen[u] = 1; for (let v = 1; v < n; v++) { if (seen[v]) continue; const w = D[u] + Math.hypot(N[v][0] - N[u][0], (N[v][1] - N[u][1]) * ZW); if (w < D[v] && free(N[u][0], N[u][1], N[v][0], N[v][1])) { D[v] = w; prev[v] = u; } } }
  if (prev[1] < 0) { // cerrado: se acerca hasta donde puede
    let best = 0, bd = 1e12; for (let i = 0; i < n; i++) if (D[i] < 1e11) { const q = Math.hypot(N[i][0] - ex, (N[i][1] - ez) * ZW); if (q < bd) { bd = q; best = i; } } const mid = []; for (let u = best; u > 0; u = prev[u]) mid.unshift(N[u]); const r = [...pre, ...mid]; r.blocked = true; return r.length ? r : Object.assign([[sx, sz]], { blocked: true });
  }
  const mid = []; for (let u = prev[1]; u > 0; u = prev[u]) mid.unshift(N[u]); return done(mid);
}
/** saca un punto de cualquier huella por el lado más corto (empujones, resbalones) */
export function unstick(cage, x, z, k = 1.3) { for (const o of obstacles(cage, k)) if (!o.ramp && !o.ham && inCore(o, x, z)) { const front = o.Z0 >= ZMIN ? o.Z0 - 0.004 : 9, back = o.Z1 <= ZMAX ? o.Z1 + 0.004 : 9; return [x, Math.abs(front - z) <= Math.abs(back - z) ? Math.max(ZMIN, Math.min(front, ZMAX)) : back]; } return null; }

/** cadena de plataformas desde el suelo hasta `id` */
const chainOf = (cage, id) => { const L = []; let p = cage.plat(id), n = 0; while (p && n++ < 6) { L.unshift(p); p = p.from === 'g' ? null : cage.plat(p.from); } return L; };
/** rampas que hay que recorrer para pasar de un nivel a otro: [{p, up}] en orden */
export function climbPath(cage, from, to) { const A = chainOf(cage, from), B = chainOf(cage, to); let i = 0; while (i < A.length && i < B.length && A[i].id === B[i].id) i++; return [...A.slice(i).reverse().map((p) => ({ p, up: false })), ...B.slice(i).map((p) => ({ p, up: true }))]; }
