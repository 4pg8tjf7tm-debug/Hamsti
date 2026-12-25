// Marioneta: enlaza posturas por inercia. Al cambiar de postura, la nueva ya está viva y lo que se amortigua es la diferencia
// (posición y velocidad) con lo que se veía; así no hay saltos ni arranques secos, aunque se interrumpa un cambio a la mitad.
// La mezcla se hace en el esqueleto: el pecho gira alrededor de la cadera y la cabeza alrededor del pecho, sin aplastarse por el camino.
// Lo usan la jaula, la adopción, las películas y los menús.
import { clamp } from '../core/math.js';
import { POSES } from './poses.js';
import { POSE0 } from './rig.js';
export const GAITS = new Set(['walk', 'trot', 'run', 'creep', 'back', 'wheel', 'climb']);
const TAU = Math.PI * 2, wrap = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
const ANG = new Set(['ca', 'da', 'hdr', 'yaw', 'pitch', 'rot']);
/** rapidez de cada parte: las manos y la cara van por delante del tronco */
const RATE = { hx: 9, hy: 9.5, hr: 9, bu: 8, bv: 8, br: 8, ca: 8.5, cl: 9, cr: 9, da: 10.5, dl: 11, hdr: 12, yaw: 10, pitch: 11, front: 9, fnx: 14, fny: 14, ffx: 13, ffy: 13, bnx: 12, bny: 12, bfx: 11.5, bfy: 11.5, arms: 13, eye: 20, ear: 14, happy: 20, mouth: 18, smile: 14, lift: 15, rot: 11, sx: 15, sy: 15 };
/** de coordenadas a esqueleto y vuelta */
const toBones = (p, o = {}) => { for (const k in p) o[k] = p[k]; const cx = p.cx - p.hx, cy = p.cy - p.hy, dx = p.hdx - p.cx, dy = p.hdy - p.cy; o.ca = Math.atan2(cy, cx); o.cl = Math.hypot(cx, cy); o.da = Math.atan2(dy, dx); o.dl = Math.hypot(dx, dy); o.bu = p.bx - (p.hx + p.cx) / 2; o.bv = p.by - (p.hy + p.cy) / 2; return o; };
const SKIP = new Set(['cx', 'cy', 'hdx', 'hdy', 'bx', 'by']);
const toXY = (b, o) => { for (const k in b) o[k] = b[k]; o.cx = b.hx + Math.cos(b.ca) * b.cl; o.cy = b.hy + Math.sin(b.ca) * b.cl; o.hdx = o.cx + Math.cos(b.da) * b.dl; o.hdy = o.cy + Math.sin(b.da) * b.dl; o.bx = (b.hx + o.cx) / 2 + b.bu; o.by = (b.hy + o.cy) / 2 + b.bv; return o; };
/** cambios que piden más calma o más nervio que el resto */
const SPEED = { freeze: 2.1, scared: 1.8, startle: 2.2, tumble: 1.7, dangle: 1.5, jump: 1.9, brake: 1.6, trip: 1.8, bat: 1.5, shakeOff: 1.5, sleep: 0.42, sleepBack: 0.4, sleepFlat: 0.38, loaf: 0.6, yawn: 0.8, stretch: 0.72, rear: 0.86, lean: 0.86, sit: 0.9, sitFront: 0.85, walk: 1.35, trot: 1.5, run: 1.6, wheel: 1.5, creep: 1.05 };

export class Blend {
  constructor() { this.off = null; this.vel = null; this.prev = null; this.cur = {}; this.out = {}; this.v = {}; this.k = 1; this.amt = 0; }
  /** fija la postura sin transición */
  snap(T) { this.prev = toBones(T); this.off = {}; this.vel = {}; this.v = {}; for (const k in this.prev) { this.off[k] = 0; this.vel[k] = 0; this.v[k] = 0; } Object.assign(this.cur, this.prev); this.amt = 0; return toXY(this.cur, this.out); }
  /** T: postura objetivo de este instante. cut=true cuando es otra distinta a la del fotograma anterior */
  step(T, dt, cut, speed = 1) {
    if (!this.prev) return this.snap(T); const n = toBones(T, this.tmp || (this.tmp = {})), h = Math.max(dt, 1e-3), o = this.off, v = this.vel;
    if (cut) { this.k = speed; for (const k in n) { if (SKIP.has(k)) continue; let d = (this.cur[k] ?? n[k]) - n[k]; if (ANG.has(k)) d = wrap(d); o[k] = d; v[k] = clamp(this.v[k] || 0, -900, 900); } }
    let amt = 0; for (const k in n) { if (SKIP.has(k) || typeof n[k] !== 'number') { this.cur[k] = n[k]; continue; } let x = n[k]; const a = o[k];
      if (a || v[k]) { // muelle con amortiguamiento crítico, resuelto de forma exacta: estable a cualquier velocidad de fotogramas
        const w = (RATE[k] || 12) * this.k, e = Math.exp(-w * dt), b = v[k] + w * a; o[k] = (a + b * dt) * e; v[k] = (v[k] - b * w * dt) * e; if (Math.abs(o[k]) < 1e-3 && Math.abs(v[k]) < 1e-2) { o[k] = 0; v[k] = 0; } x += o[k]; amt = Math.max(amt, ANG.has(k) ? Math.abs(o[k]) * 20 : Math.abs(o[k])); }
      const p = this.cur[k]; if (p !== undefined && dt > 0) { let d = x - p; if (ANG.has(k)) d = wrap(d); this.v[k] = (this.v[k] || 0) * 0.35 + (d / h) * 0.65; } this.cur[k] = x; }
    this.amt = amt; const q = toXY(this.cur, this.out);
    // los pies que cambian de sitio dan un pasito: se levantan mientras viajan
    if (amt > 0.5) { const s = this.cur.arms > 0.5 ? 0 : 1; for (const [x, y, m] of [['bnx', 'bny', 1], ['bfx', 'bfy', 1], ['fnx', 'fny', s], ['ffx', 'ffy', s]]) { const sp = Math.abs(v[x] || 0); if (sp > 12 && q[y] > -8 && T[y] > -8) q[y] -= Math.min(6.5, (sp - 12) * 0.055) * m; const vy = Math.abs(v[y] || 0); if (vy > 40 && x[0] === 'b') q[x] += Math.min(9, (vy - 40) * 0.05); } }
    return q;
  }
}

/** Mezclador por nombre de postura */
export class Mixer {
  constructor(name = 'sit') { this.name = name; this.b = new Blend(); this.out = this.b.snap({ ...POSE0, ...(POSES[name] || POSES.sit)(0) }); this.cut = false; }
  to(name) { if (name === this.name) return; this.speed = (SPEED[name] || 1) * (/^sleep/.test(this.name) && !/^sleep/.test(name) ? 0.62 : 1); this.name = name; this.cut = true; }
  update(ph, dt) { const T = (POSES[this.name] || POSES.sit)(ph); this.out = this.b.step(T, dt, this.cut, this.speed); this.cut = false; return this.out; }
  /** 1 mientras dura el cambio, 0 asentado */
  get busy() { return clamp(this.b.amt / 12); }
}

/** Para dibujos sueltos (películas, menús): recibe la postura que toque en cada fotograma y se ocupa de que nunca salte */
export class Follow {
  constructor() { this.b = new Blend(); this.key = null; this.last = null; this.t = null; }
  get(pose, key, t) {
    const dt = this.t === null ? 0 : clamp(t - this.t, 0, 0.1); if (this.t !== null && (t < this.t - 0.02 || t - this.t > 0.6)) this.b.prev = null; this.t = t; let cut = this.key !== null && key !== this.key;
    // también detecta posturas sueltas que cambian de golpe sin avisar
    if (!cut && this.last && dt > 0) { const j = Math.max(Math.abs(pose.hy - this.last.hy), Math.abs(pose.cy - this.last.cy), Math.abs(pose.hdy - this.last.hdy), Math.abs(pose.hdx - this.last.hdx)); if (j > 9 && j > dt * 420) cut = true; }
    this.last = { hy: pose.hy, cy: pose.cy, hdy: pose.hdy, hdx: pose.hdx }; this.key = key; const o = this.b.step(pose, dt, cut, SPEED[key] || 1.1); return o;
  }
}
