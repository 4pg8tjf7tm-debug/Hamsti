// Lecho excavable. Es un relieve de verdad: cuatro filas de profundidad (del cristal al fondo), cada una con su perfil de alturas.
// Cavar quita material de donde se cava y lo deja detrás; las paredes demasiado empinadas se derrumban.
import { clamp } from '../core/math.js';
export const DX = 20, ROWS = 4, ZR = [0.03, 0.3, 0.62, 0.97], CHUNK = 10; const LOW = 24;
/** separación real entre filas, en unidades de la jaula */
const GAP = [0, 1, 2].map((i) => (ZR[i + 1] - ZR[i]) * 420);
export class Terrain {
  constructor(W, base = 124, prof = null, saved = null) {
    this.W = W; this.n = Math.round(W / DX) + 1; this.base = base; this.prof = prof; this.h = []; this.ver = 0; this.full = true;
    for (let r = 0; r < ROWS; r++) { const a = new Float32Array(this.n), s = saved?.[r]; for (let i = 0; i < this.n; i++) a[i] = s?.length === this.n && isFinite(s[i]) ? s[i] : this.rest(i, r); this.h.push(a); }
    this.chunks = Math.ceil((this.n - 1) / CHUNK); this.dirty = Array.from({ length: ROWS }, () => new Uint8Array(this.chunks).fill(1));
  }
  /** altura natural de la jaula en ese punto: cada modelo tiene su relieve */
  rest(i, r) { const x = i * DX; return this.base + (this.prof ? this.prof(x / this.W, ZR[r]) : 0) + Math.sin(i * 0.31 + r) * 4 + Math.sin(i * 0.83 + 2 + r * 1.7) * 3; }
  setBase(b) { const d = b - this.base; if (!d) return; this.base = b; for (const a of this.h) for (let i = 0; i < this.n; i++) a[i] += d; this.touch(); }
  touch() { for (const d of this.dirty) d.fill(1); this.ver++; }
  mark(r, i) { const c = i / CHUNK; this.dirty[r][Math.min(this.chunks - 1, c | 0)] = 1; if (i && i % CHUNK === 0) this.dirty[r][(c | 0) - 1] = 1; }
  row(z) { let b = 0, d = 9; for (let r = 0; r < ROWS; r++) { const q = Math.abs(ZR[r] - z); if (q < d) { d = q; b = r; } } return b; }
  rowAt(r, x) { const f = clamp(x / DX, 0, this.n - 1.001), i = f | 0, k = f - i, h = this.h[r]; return h[i] * (1 - k) + h[i + 1] * k; }
  at(x, z = 0.3) { if (z <= ZR[0]) return this.rowAt(0, x); for (let r = 0; r < ROWS - 1; r++) if (z <= ZR[r + 1]) { const k = (z - ZR[r]) / (ZR[r + 1] - ZR[r]); return this.rowAt(r, x) * (1 - k) + this.rowAt(r + 1, x) * k; } return this.rowAt(ROWS - 1, x); }
  slope(x, z = 0.3, d = 24) { return (this.at(x + d, z) - this.at(x - d, z)) / (d * 2); }
  get low() { return Math.max(LOW, this.base * 0.2); }
  /** Quita material en (x, z) y lo lanza hacia `dir`. Lo que sale de un lado aparece en el otro: el volumen se conserva */
  dig(x, z, amt, dir = -1, width = 66) {
    let got = 0; const low = this.low, X = dir * (width + 62); for (let r = 0; r < ROWS; r++) { const kz = Math.max(0, 1 - (Math.abs(ZR[r] - z) / 0.36) ** 2); if (kz <= 0) continue; const h = this.h[r]; let g = 0; for (let i = Math.max(0, Math.ceil((x - width) / DX)); i <= Math.min(this.n - 1, (x + width) / DX); i++) { const c = Math.cos(((i * DX - x) / width) * Math.PI / 2) ** 2, t = Math.min(amt * c * kz, (h[i] - low) * 0.3); if (t > 0) { h[i] -= t; g += t; this.mark(r, i); } }
      if (g > 0) { let s = 0; const px = x + X; for (let i = 0; i < this.n; i++) { const d = Math.abs(i * DX - px); if (d < 84) s += Math.cos((d / 84) * Math.PI / 2) ** 2; } if (s > 0.5) for (let i = 0; i < this.n; i++) { const d = Math.abs(i * DX - px); if (d < 84) { h[i] += (g * Math.cos((d / 84) * Math.PI / 2) ** 2) / s; this.mark(r, i); } } else { const n = Math.min(this.n - 1, Math.max(0, Math.round((x - X * 0.6) / DX))); h[n] += g; this.mark(r, n); } } got += g; }
    if (got) this.ver++; return got;
  }
  smoothAt(x, z = 0.3, amt = 0.2, width = 90) { for (let r = 0; r < ROWS; r++) { const kz = clamp(1.3 - Math.abs(ZR[r] - z) * 2.4); if (kz <= 0) continue; const h = this.h[r]; for (let i = Math.max(1, Math.ceil((x - width) / DX)); i < Math.min(this.n - 1, (x + width) / DX); i++) { const m = (h[i - 1] + h[i + 1] + this.rest(i, r)) / 3; h[i] += (m - h[i]) * amt * kz * (1 - Math.abs(i * DX - x) / width); this.mark(r, i); } } this.ver++; }
  /** Derrumbe: donde la pendiente supera el ángulo de reposo (medido contra la gravedad real del móvil), el material resbala */
  relax(dt, gx, gy, agit = 0) {
    const t = clamp(gx / Math.max(0.12, gy), -3, 3), rep = 0.78 * (1 - Math.min(0.75, agit)), k = Math.min(0.24, dt * 5); let moved = 0; const min = LOW - 4;
    const pour = (A, B, i, j, d, rA, rB, tt) => { const s = (A[i] - B[j]) / d + tt; let f = 0; if (s > rep) f = (s - rep) * d * k; else if (s < -rep) f = (s + rep) * d * k; if (!f) return; f = f > 0 ? Math.min(f, Math.max(0, A[i] - min)) : Math.max(f, -Math.max(0, B[j] - min)); if (Math.abs(f) < 0.02) return; A[i] -= f; B[j] += f; moved += Math.abs(f); this.mark(rA, i); this.mark(rB, j); };
    for (let r = 0; r < ROWS; r++) { const h = this.h[r]; for (let i = 0; i < this.n - 1; i++) pour(h, h, i, i + 1, DX, r, r, t); if (r < ROWS - 1) { const g = this.h[r + 1]; for (let i = 0; i < this.n; i++) pour(h, g, i, i, GAP[r] * 0.8, r, r + 1, 0); } }
    // los picos y los filos se redondean enseguida: la viruta no se sostiene en punta
    for (let r = 0; r < ROWS; r++) { const h = this.h[r]; for (let i = 1; i < this.n - 1; i++) { const m = (h[i - 1] + h[i + 1]) / 2, e = m - h[i], lim = 1.5; if (Math.abs(e) <= lim) continue; const q = (e - Math.sign(e) * lim) * Math.min(0.5, dt * 7); if (Math.abs(q) < 0.02) continue; h[i] += q; h[i - 1] -= q / 2; h[i + 1] -= q / 2; this.mark(r, i); moved += Math.abs(q) * 0.3; } }
    // muy poco a poco el lecho recupera su forma: ninguna zanja dura para siempre
    if (Math.abs(t) < 0.25 && (this.sl = (this.sl || 0) + dt) > 0.5) { const q = this.sl; this.sl = 0; for (let r = 0; r < ROWS; r++) { const h = this.h[r]; for (let i = 0; i < this.n; i++) { const e = this.rest(i, r) - h[i]; if (Math.abs(e) > 1.5) { h[i] += e * q * 0.0005; if (Math.abs(e) > 4) this.mark(r, i); } } } }
    if (moved > 0.05) this.ver++; return moved;
  }
  save() { return this.h.map((a) => Array.from(a, (v) => Math.round(v))); }
}
