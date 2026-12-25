// Movimiento expresivo: mezcla de posturas sin tirones y la vida involuntaria que nunca se detiene
// (respiración, mirada, hocico, bigotes, orejas, parpadeo y pequeños temblores).
import { clamp, rand, approach } from '../core/math.js';
export { Mixer, GAITS } from '../art/puppet.js';
const wob = (t, a, b, c) => Math.sin(t * a) * 0.5 + Math.sin(t * b + 1.7) * 0.32 + Math.sin(t * c + 4.1) * 0.18;
export class Life {
  constructor(T) { this.T = T; this.s = rand(0, 99); this.t = 0; this.blinkT = rand(1, 4); this.gx = 0.3; this.gy = 0; this.tx = 0.3; this.ty = 0; this.gazeT = 1; this.sn = 0; this.snT = rand(0.5, 2); this.snOn = false; this.eL = this.eR = 0; this.earT = rand(1, 4); this.attn = 0; this.foot = 0; this.twT = rand(5, 12); this.lag = { x: 0, y: 0, vx: 0, vy: 0, px: null, py: 0, j: 0, vj: 0 }; }
  /** añade la capa involuntaria sobre la postura `p` (objeto nuevo en cada llamada) */
  apply(p, dt, o) {
    const T = this.T, t = (this.t += dt) + this.s, z = o.asleep, q = { ...p }; const calm = z ? 0.55 : 1, move = o.moving ? 0.35 : 1;
    // respiración: más lenta y honda dormido, rápida tras correr
    const f = z ? 3.1 : 7.2 + (o.puff || 0) * 9, a = z ? 1.15 : (0.42 + (o.puff || 0) * 0.6) * move, br = Math.sin(t * f); q.br += br * a; q.cr += Math.sin(t * f - 0.5) * a * 0.55; q.hr += Math.sin(t * f + 0.5) * a * 0.35; q.cy -= br * a * 0.3; if (z) q.hdy -= br * 0.5;
    if (!z) { // cabeza: nunca del todo quieta
      q.hdx += wob(t, 0.9, 1.7, 3.1) * 1.3 * move; q.hdy += wob(t + 9, 1.1, 2.1, 3.7) * 1.2 * move; q.hdr += wob(t + 3, 0.7, 1.3, 2.9) * 0.035 * move; q.bx += wob(t + 20, 0.31, 0.53, 0.9) * 0.9 * move; q.hx += wob(t + 40, 0.27, 0.6, 1.1) * 0.8 * move;
      // mirada con movimientos bruscos y fijaciones
      this.gazeT -= dt; if (o.look) { this.tx = o.look[0]; this.ty = o.look[1]; if (this.gazeT < 0) this.gazeT = 0.4; } else if (this.gazeT <= 0) { this.gazeT = rand(0.5, 2.8) * (1.3 - T.curiosity * 0.5); this.tx = rand(-0.35, 0.95); this.ty = rand(-0.5, 0.35); } this.gx = approach(this.gx, this.tx, 24, dt); this.gy = approach(this.gy, this.ty, 24, dt); this.hy = approach(this.hy || 0, this.gy, 4.5, dt); this.hx = approach(this.hx || 0, this.gx - 0.3, 4, dt);
      const g = o.look ? 1 : 0.55; q.px = q.px * 0.35 + this.gx * 0.65; q.py = clamp(q.py + this.gy * 0.8, -1, 1); q.pitch += this.hy * 0.2 * g * move; q.hdr += this.hy * 0.07 * g * move; q.yaw = clamp(q.yaw - this.hx * 0.16 * g * move, -0.2, 1);
      // olfateo a ráfagas: nariz y bigotes
      this.snT -= dt; if (this.snT <= 0) { this.snOn = !this.snOn; this.snT = this.snOn ? rand(0.5, 1.6) : rand(0.4, 2.6) * (1.4 - T.curiosity * 0.7); } this.sn = approach(this.sn, this.snOn ? 0.75 : 0, 9, dt); q.sniff += this.sn;
      this.earT -= dt; if (this.earT <= 0) { this.earT = rand(1.2, 5.5); const k = rand(-0.5, 0.35); if (Math.random() < 0.5) this.eL = k; else this.eR = k; if (Math.random() < 0.25) this.eL = this.eR = k * 0.7; }
      this.blinkT -= dt; const b = this.blinkT; if (b < 0.13 && q.eye > 0.3 && !q.happy) q.eye *= Math.min(1, Math.abs(b - 0.065) / 0.065) ** 1.4; if (b <= 0) this.blinkT = Math.random() < 0.16 ? 0.28 : rand(1.5, 6);
    } else { this.twT -= dt; if (this.twT <= 0) { this.twT = rand(5, 15); const r = Math.random(); if (r < 0.4) this.eL = 0.55; else if (r < 0.6) this.eR = 0.45; else this.foot = 1; this.sn = r > 0.75 ? 0.9 : 0; } this.sn = approach(this.sn, 0, 1.2, dt); q.sniff = (q.sniff || 0) * 0.3 + this.sn; }
    this.foot = approach(this.foot, 0, 5, dt); if (this.foot > 0.02) { q.bnx += Math.sin(t * 34) * 2.4 * this.foot; q.fny -= Math.abs(Math.sin(t * 30)) * 2 * this.foot; }
    // inercia: orejas, mofletes y barriga llegan un poco después que el cuerpo
    { const G = this.lag, hx = q.hdx + (o.wx || 0), hy = q.hdy + q.lift + (o.wy || 0), n = Math.max(1, Math.ceil(dt / 0.02)), h = dt / n; if (G.px === null || dt <= 0) { G.px = hx; G.py = hy; } const ax = clamp((hx - G.px) / Math.max(dt, 1e-3), -500, 500), ay = clamp((hy - G.py) / Math.max(dt, 1e-3), -500, 500); G.px = hx; G.py = hy; for (let i = 0; i < n; i++) { G.vx += (-G.x * 190 - G.vx * 15 + ax * 9) * h; G.vy += (-G.y * 190 - G.vy * 15 + ay * 9) * h; G.x += G.vx * h; G.y += G.vy * h; G.vj += (-G.j * 150 - G.vj * 11 + ay * 5) * h; G.j += G.vj * h; } const e = clamp(G.y * 0.02 - Math.abs(G.x) * 0.006, -0.5, 0.35); q.earL = (q.earL || 0) + e; q.earR = (q.earR || 0) + e * 0.8; q.sy *= 1 + clamp(G.j * 0.0022, -0.035, 0.035); q.sx *= 1 - clamp(G.j * 0.0016, -0.026, 0.026); q.br += clamp(G.j * 0.05, -1.4, 1.4); }
    this.attn = approach(this.attn, o.attn || 0, 8, dt); this.eL = approach(this.eL, 0, 5, dt); this.eR = approach(this.eR, 0, 5, dt); q.earL = (q.earL || 0) + this.eL * calm + this.attn * 0.25; q.earR = (q.earR || 0) + this.eR * calm + this.attn * 0.25; return q;
  }
}
