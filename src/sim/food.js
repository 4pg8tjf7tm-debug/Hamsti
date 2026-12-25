// Comida de verdad: cada grano es un cuerpo físico con su valor. Cae desde donde se vierte, se amontona en el cuenco, se derrama si vuelca
// y solo desaparece cuando alguien se lo come o se barre. La cantidad de un comedero es, literalmente, lo que tiene dentro.
import { clamp, rand } from '../core/math.js';
import { ITEM } from '../data/items.js';
import { shapeOf } from '../data/shapes.js';
import { capOf } from './needs.js';
import { PX } from '../physics/world.js';
const LANE = [-0.018, 0, 0.018];
export class Food {
  constructor(cage) { this.c = cage; this.G = cage.phys.grains; this.pours = []; this.k = 0; this.cnt = 0; }
  body(it) { return this.c.phys.bodies.get(it.uid) || this.c.phys.furn.get(it.uid); }
  /** punto del mundo → coordenadas propias del recipiente */
  local(u, x, y) { const p = u.b.getPosition(), a = -u.b.getAngle(), dx = x - p.x * PX, dy = y - p.y * PX; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]; }
  world(u, x, y) { const p = u.b.getPosition(), a = u.b.getAngle(); return [p.x * PX + x * Math.cos(a) - y * Math.sin(a), p.y * PX + x * Math.sin(a) + y * Math.cos(a)]; }
  value(it) { return capOf(it, this.c.fxc) / shapeOf(it.id).basin.n; }
  /** ¿está este grano dentro del cuenco? */
  inside(u, g) { const B = u.sh.basin, p = g.b.getPosition(), [x, y] = this.local(u, p.x * PX, p.y * PX); return Math.abs(x) < B.half + 6 && y < B.floor + 10 && y > B.top - 44 && Math.abs(g.z - u.z) < 0.06 && Math.cos(u.b.getAngle()) > 0.3; }
  /** al abrir la partida, el cuenco ya aparece lleno hasta donde estaba */
  settleIn(it) { const u = this.body(it); if (!u?.sh.basin) return; const B = u.sh.basin, v = this.value(it), n = clamp(Math.round((it.fill || 0) / v), it.fill > 0.4 * v ? 1 : 0, B.n + 6); for (let i = 0; i < n; i++) { const w = B.low * 0.8, lane = i % 3, row = Math.floor(i / 3 / 5), [x, y] = this.world(u, -w + ((Math.floor(i / 3) % 5) / 4) * w * 2 + rand(-3, 3), B.floor - 12 - row * 15); this.mk(x, y, it, lane, v); } }
  mk(x, y, it, lane, v, vy = 0) { const z = (this.body(it)?.z ?? it.z ?? ITEM[it.id].z) + LANE[lane]; this.k++; return this.c.phys.addGrain(x, y, z, { lane, v, vy, vx: rand(-14, 14), w: rand(-6, 6), k: (this.k * 5) % 7 }); }
  loose(L) { for (const [x, z, k, v] of L || []) { const g = this.c.phys.addGrain(x, -this.c.ter.at(x, z) - 10, z, { k, v }); g.out = true; } }
  /** empieza a verter: los granos salen del cazo uno a uno; si se mueve el cuenco, caen fuera */
  pour(it, amount) { const v = this.value(it), n = Math.max(1, Math.round(amount / v)), u = this.body(it); if (!u) return; const top = this.world(u, 0, u.sh.basin.top); this.pours.push({ it, n, v, t: -0.28, x: top[0], y: top[1] - 150, z: u.z, acc: 0, dur: 0.28 + n / 42, i: 0 }); }
  pouring(it) { return this.pours.find((p) => p.it === it); }
  step(h) {
    const c = this.c; for (const p of this.pours) { p.t += h; if (p.t > 0 && p.i < p.n) { p.acc += h * 42; while (p.acc >= 1 && p.i < p.n) { p.acc--; const lane = p.i % 3, g = c.phys.addGrain(p.x + rand(-16, 16), p.y + 24, p.z + LANE[lane], { lane, v: p.v, vx: rand(-20, 20), vy: 190, w: rand(-7, 7), k: (this.k++ * 5) % 7 }); void g; p.i++; if (p.i % 4 === 0) c.sound('grain'); } } } if (this.pours.length) this.pours = this.pours.filter((p) => p.t < p.dur + 0.45);
    // recuento dos veces por segundo: qué hay dentro de cada comedero y qué ha acabado fuera
    if (++this.cnt >= 15) { this.cnt = 0; this.count(); }
  }
  count() { const bowls = this.c.fxc.bowls, S = bowls.map((it) => [it, this.body(it), 0]).filter((q) => q[1]?.sh.basin); for (const g of this.G) { g.t += 0.25; g.bowl = null; for (const q of S) if (this.inside(q[1], g)) { q[2] += g.v; g.bowl = q[0].uid; break; } if (g.taken) continue; g.out = !g.bowl && g.t > 1.5 && this.c.phys.speed(g) < 60; } for (const q of S) q[0].fill = Math.round(q[2] * 100) / 100; if (this.G.size > 330) { let n = this.G.size - 330; for (const g of [...this.G]) if (g.out && n-- > 0) this.c.phys.destroy(g); } }
  /** granos al alcance de un hocico: dentro del mismo cuenco o, si `floor`, los del suelo */
  near(x, y, z, r, uid = null) { let best = null, bd = r; for (const g of this.G) { if (g.taken || (uid ? g.bowl !== uid : !g.out) || Math.abs(g.z - z) > 0.12) continue; const p = g.b.getPosition(), d = Math.hypot(p.x * PX - x, (p.y * PX - y) * 0.8); if (d < bd) { bd = d; best = g; } } return best; }
  /** el montoncito derramado más cercano */
  spill(x, z, max = 900) { let best = null, bd = max; for (const g of this.G) { if (!g.out || g.taken) continue; const p = g.b.getPosition(), px = p.x * PX, d = Math.abs(px - x) + Math.abs(g.z - z) * 420; if (d < bd && -p.y * PX - this.c.ter.at(px, g.z) < 60) { bd = d; best = g; } } return best; }
  take(g) { const p = g.b.getPosition(), r = { x: p.x * PX, y: p.y * PX, z: g.z, k: g.k, v: g.v, uid: g.bowl, a: g.b.getAngle() }; this.c.phys.destroy(g); return r; }
  sweep(x, z, r) { let n = 0; for (const g of [...this.G]) { const p = g.b.getPosition(); if (g.out && Math.abs(p.x * PX - x) < r && Math.abs(g.z - z) < 0.45) { this.c.phys.destroy(g); n++; } } return n; }
  drop(uid) { for (const g of [...this.G]) if (g.bowl === uid) this.c.phys.destroy(g); }
  save() { const L = []; for (const g of this.G) if (g.out && L.length < 90) { const p = g.b.getPosition(); L.push([Math.round(p.x * PX), Math.round(g.z * 100) / 100, g.k, Math.round(g.v * 100) / 100]); } return L; }
}
