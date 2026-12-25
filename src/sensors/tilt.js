// Acelerómetro y giroscopio → gravedad virtual. Incluye calibración, filtro, sensibilidad y control alternativo.
import { clamp, approach } from '../core/math.js';
const G = 9.81;
export class Tilt {
  /** fuente propia de la app móvil ({start, stop}); en la web se usa DeviceMotionEvent */
  static source = null;
  constructor() { this.raw = [0, 0, 0]; this.has = false; this.enabled = false; this.neutral = null; this.f = [0, G, 0]; this.sens = 1; this.manual = { x: 0, y: 0, on: false }; this.keys = { l: 0, r: 0, u: 0, d: 0 }; this.gx = 0; this.gy = 1; this.shake = 0; this.jerk = [0, 0]; this.rot = 0; this.last = 0; this.onMotion = this.onMotion.bind(this); this.state = 'idle'; }
  static get supported() { return !!Tilt.source || typeof DeviceMotionEvent !== 'undefined'; }
  static get needsPrompt() { return !Tilt.source && typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function'; }
  /** Llamar desde un toque. iOS exige permiso; Android no pregunta. */
  async start() {
    if (this.enabled) return this.state; if (!Tilt.supported) return (this.state = 'none'); let ans = 'granted'; this.enabled = true; this.state = 'waiting';
    if (Tilt.needsPrompt) { try { ans = await DeviceMotionEvent.requestPermission(); } catch { ans = 'denied'; } }
    // algunos navegadores responden «no» y aun así entregan datos: decide lo que llega de verdad
    if (!this.enabled) return this.state; if (Tilt.source) { this.nat ||= (v, dt, ang) => { if (this.enabled) this.feed(v, dt, ang); }; if (await Tilt.source.start(this.nat).catch(() => false)) return (this.state = 'on'); this.enabled = false; return (this.state = 'none'); } else addEventListener('devicemotion', this.onMotion); await new Promise((r) => setTimeout(r, 900)); if (this.state !== 'waiting') return this.state; if (!this.has) { Tilt.source?.stop().catch(() => { }); removeEventListener('devicemotion', this.onMotion); this.enabled = false; } return (this.state = this.has ? 'on' : ans === 'granted' ? 'none' : 'denied');
  }
  stop() { Tilt.source?.stop().catch(() => { }); removeEventListener('devicemotion', this.onMotion); this.enabled = false; this.has = false; this.state = 'idle'; }
  onMotion(e) {
    const a = e.accelerationIncludingGravity; if (!a || a.x === null) return;
    // Android entrega +g hacia arriba; iOS con signo contrario. Se normaliza a «vector de gravedad».
    const ios = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && Tilt.needsPrompt; const s = ios ? 1 : -1; const v = [a.x * s, a.y * s, a.z * s]; const la = e.acceleration;
    this.feed(v, (e.interval > 1 ? e.interval / 1000 : e.interval) || 0.016, screen.orientation?.angle ?? window.orientation ?? 0, la && la.x !== null ? Math.hypot(la.x, la.y, la.z || 0) : null);
  }
  /** v: vector de gravedad en m/s² y ejes del aparato; turn: giro de la pantalla en grados */
  feed(v, step, turn, force = null) {
    if (!this.has) { this.has = true; this.state = 'on'; this.f = null; }
    // de ejes del aparato a ejes de la interfaz (x derecha, y abajo, z hacia fuera)
    const ang = ((turn + this.rot) % 360 + 360) % 360; let x, y; if (ang === 90) { x = -v[1]; y = -v[0]; } else if (ang === 270) { x = v[1]; y = v[0]; } else if (ang === 180) { x = -v[0]; y = v[1]; } else { x = v[0]; y = -v[1]; }
    const p = [x, y, v[2]]; if (!this.f) { this.f = [...p]; if (!this.neutral) this.calibrate(); }
    const dt = Math.min(0.1, step); const k = 1 - Math.exp(-dt * 9); for (let i = 0; i < 3; i++) this.f[i] += (p[i] - this.f[i]) * k;
    const lin = force ?? Math.hypot(p[0] - this.f[0], p[1] - this.f[1], p[2] - this.f[2]);
    if (lin > 2.2) { this.jerk[0] += clamp((p[0] - this.f[0]) * 0.012, -0.5, 0.5); this.jerk[1] += clamp((p[1] - this.f[1]) * 0.012, -0.5, 0.5); } this.shake = Math.max(this.shake, clamp((lin - 5) / 16)); this.last = performance.now();
  }
  /** La posición actual pasa a ser «jaula recta» */
  calibrate() { if (this.f) { const m = Math.hypot(...this.f) || 1; this.neutral = this.f.map((v) => v / m); } this.manual.x = this.manual.y = 0; return this.neutral; }
  /** Rotación mínima que lleva la posición neutra a «abajo» */
  mapped() {
    const m = Math.hypot(...this.f) || 1, g = this.f.map((v) => v / m), n = this.neutral || [0, 1, 0], t = [0, 1, 0]; const c = n[1]; if (c > 0.9999) return [g[0], g[1]]; if (c < -0.999) return [g[0], -g[1]];
    const ax = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]]; const s = Math.hypot(...ax); const k = ax.map((v) => v / s); const d = k[0] * g[0] + k[1] * g[1] + k[2] * g[2]; const cr = [k[1] * g[2] - k[2] * g[1], k[2] * g[0] - k[0] * g[2], k[0] * g[1] - k[1] * g[0]]; const r = [0, 1, 2].map((i) => g[i] * c + cr[i] * s + k[i] * d * (1 - c)); return [r[0], r[1]];
  }
  setManual(x, y) { this.manual.on = true; this.manual.x = clamp(x, -1, 1); this.manual.y = clamp(y, -1, 1); }
  clearManual() { this.manual.on = false; }
  bump(p = 0.8) { this.shake = Math.max(this.shake, p); this.jerk[0] += (Math.random() - 0.5) * 1.6 * p; this.jerk[1] -= 0.9 * p; }
  update(dt) {
    let tx = 0, ty = 1; const kx = this.keys.r - this.keys.l, ky = this.keys.u;
    if (this.manual.on || kx || ky) { const a = this.manual.on ? this.manual.x : kx * 0.62; const lift = this.manual.on ? Math.max(0, -this.manual.y) : ky; tx = Math.sin(a * 1.45); ty = Math.cos(a * 1.45) * (1 - lift * 1.75); }
    else if (this.has && this.enabled) { const [x, y] = this.mapped(); let m = Math.hypot(x, y); const w = clamp((m - 0.16) / 0.3); let a = Math.atan2(x, y) * w * this.sens; if (Math.abs(a) < 0.05) a = 0; else a -= Math.sign(a) * 0.05; m = Math.max(0.55, Math.min(1, m)); tx = Math.sin(a) * m; ty = Math.cos(a) * m; }
    this.gx = approach(this.gx, tx, 11, dt); this.gy = approach(this.gy, ty, 11, dt); this.shake = Math.max(0, this.shake - dt * 1.3); const j = [this.jerk[0], this.jerk[1]]; this.jerk[0] = this.jerk[1] = 0; return j;
  }
  get angle() { return Math.atan2(this.gx, this.gy); }
}
