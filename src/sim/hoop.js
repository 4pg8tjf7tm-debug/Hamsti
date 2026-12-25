// Canasta: arrastra y suelta la pelota para lanzarla. Solo vale si se lanza desde lejos, vuela sola y cruza el aro de arriba abajo; cada tiro cuenta una vez.
import { ITEM } from '../data/items.js';
import { CFG } from '../data/config.js';
import { uid } from '../core/math.js';
import { PX } from '../physics/world.js';
export class Hoops {
  constructor(cage) { this.c = cage; this.shot = null; this.net = 0; }
  ring(it) { const r = ITEM[it.id].hoop, u = this.c.phys.furn.get(it.uid); if (!u) return null; const x = r.x * (u.flip || 1), c = Math.cos(u.a), s = Math.sin(u.a); return { x: u.x + c * x - s * r.y, y: u.y + s * x + c * r.y, r: r.r, z: u.z, it }; }
  list() { return this.c.home.items.filter((i) => i.on && ITEM[i.id].hoop).map((i) => this.ring(i)).filter(Boolean); }
  /** al soltar, el objeto sale con la velocidad del dedo (suavizada: un latigazo no lo dispara) y no con la que llevaba el muelle que lo arrastraba */
  fling(u, v) { if (!v) return; const sp = Math.hypot(v.x, v.y); if (sp < 1.6) return; const k = (23 * (1 - Math.exp(-sp / 22)) * Math.max(0.5, Math.min(1, 1.15 - u.b.getMass() * 0.25))) / sp; u.b.setLinearVelocity({ x: v.x * k, y: v.y * k }); if (u.sh.round) u.b.setAngularVelocity(v.x * k * 0.5); }
  /** punto horizontal por el que la bola bajará a la altura `ty`, integrando igual que el motor */
  land(px, py, vx, vy, ty, u) { const G = this.c.phys.world.getGravity(), h = 1 / 60, k = 1 / (1 + h * u.b.getLinearDamping()); let T = 0; for (let n = 0; n < 240; n++) { vx = (vx + G.x * h) * k; vy = (vy + G.y * h) * k; px += vx * h; T += h; const q = py; py += vy * h; if (vy > 0 && q < ty && py >= ty) return [px, T]; if (vy > 0 && py > ty) break; } return null; }
  /** al soltar una pelota arrastrada empieza un tiro; al volver a cogerla, el tiro muere */
  release(u) { this.shot = null; const v = u.b.getLinearVelocity(), sp = v.length(); if (!u.sh.round || u.r > 46) return; const R = this.list(); if (!R.length || sp < 2.4) return; const [x, y] = this.c.phys.pos(u); let best = null, bd = 1e9; for (const r of R) { const d = Math.hypot(x - r.x, y - r.y); if (d < bd) { bd = d; best = r; } } const far = Math.abs(x - best.x) >= CFG.basket.minDist; // un tiro que iba a pasar rozando recibe una corrección mínima: el pulso del dedo no es tan fino como el ojo
    if (far && v.y < 0 && this.c.phys.gy > 0.4) { const B = CFG.basket, tx = (best.x + Math.sign(v.x) * 9) / PX, ty = best.y / PX; let s = 1, e = null; /* primero la fuerza: la más parecida a la suya que lleve la bola al aro; luego un pelín de puntería */ for (let i = 0; i <= 2 * B.power * 50; i++) { const q = 1 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.02, r = this.land(x / PX, y / PX, v.x * q, v.y * q, ty, u); if (r && (!e || Math.abs(tx - r[0]) < Math.abs(tx - e[0]) - 0.12)) { e = r; s = q; } } const m = e ? tx - e[0] : 9; if (Math.abs(m) * PX < B.assistR) { const T = e[1]; u.b.setLinearVelocity({ x: v.x * (1 + (s - 1) * B.assist) + (m / (T - 0.06 * T * T)) * B.assist, y: v.y * (1 + (s - 1) * B.assist) }); } }
    this.shot = { id: uid('s'), u, far, x, y, up: false, t: 0, prev: null, done: false }; }
  grabbed() { this.shot = null; }
  /** la jaula tiene fondo: lo que se lleva o vuela cerca de una canasta, un circuito o una cama elástica se coloca a su misma profundidad */
  align(h) {
    const P = this.c.phys; let M = null; for (const [, u] of P.bodies) { if (!u.held && !(u.b.isAwake() && u.b.getLinearVelocity().length() > 0.8)) continue; M ||= [...P.furn.values()].filter((f) => f.sh.mag); if (!M.length) return; const p = u.b.getPosition(), x = p.x * 100, y = p.y * 100; for (const f of M) { const m = f.sh.mag, dx = (x - f.x) * (f.flip || 1); if (dx > m[0] - 40 && dx < m[1] + 40 && y - f.y > m[2] && y - f.y < m[3] && Math.abs(u.z - f.z) > 0.004) { P.setZ(u, u.z + (f.z - u.z) * Math.min(1, h * (u.held ? 7 : 11))); u.it.z = u.z; break; } } }
  }
  step(h) {
    this.net = Math.max(0, this.net - h * 1.2); this.align(h); const P = this.c.phys, R = this.list(), s = this.shot; if (!R.length) return;
    for (const [, u] of P.bodies) { // la red se mueve con cualquier bola que la cruce; pagar es otra historia
      if (!u.sh.round || u.r > 50 || !u.b.isAwake()) { u.hp = null; continue; } const [x, y] = P.pos(u), v = u.b.getLinearVelocity(), mine = s?.u === u; if (u.hp) for (const r of R) {
        if (Math.abs(u.z - r.z) > 0.12 || Math.abs(x - r.x) > 240) continue; const [px, py] = u.hp, up = py > r.y && y <= r.y, down = py < r.y && y >= r.y && v.y > 0; if (!up && !down) continue; const k = (r.y - py) / (y - py || 1), cx = px + (x - px) * k; if (Math.abs(cx - r.x) > r.r - u.r * 0.4) continue;
        if (up) { this.net = Math.max(this.net, 0.7); if (mine) s.done = true; continue; } // subió por debajo del aro: ese tiro ya no vale
        this.net = 1; this.netIt = r.it.uid; this.c.sound('swish'); u.b.setLinearVelocity({ x: v.x * 0.35, y: v.y * 0.62 }); /* la red la frena */ if (mine && !u.held && !s.done && s.t > 0.12) { s.done = true; this.c.scored(s, r); }
      } u.hp = [x, y]; }
    if (s && ((s.t += h) > 7 || !P.bodies.has(s.u.it.uid) || s.u.held || (s.t > 1 && s.u.b.getLinearVelocity().length() < 0.15))) this.shot = null;
  }
}
