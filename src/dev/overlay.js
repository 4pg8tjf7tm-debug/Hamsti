// Capas de depuración sobre la jaula: colisiones, puntos de interacción, rutas y estados. Solo se carga con ?dev=1
import { ITEM } from '../data/items.js'; import { shapeOf } from '../data/shapes.js';
const PX = 100, TAU = Math.PI * 2, COL = { static: '#3ddc97', kinematic: '#ffd23f', dynamic: '#ff5d8f' };
export function overlay(on) {
  return (c, cage, P) => {
    const ph = cage.phys; c.save(); c.lineJoin = 'round'; const text = (s, x, y, col = '#fff') => { c.font = '600 19px ui-monospace, monospace'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = 'rgba(20,10,5,.8)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };
    if (on.col) { // forma real de cada cuerpo físico, dibujada a la profundidad del objeto
      const zOf = new Map(); for (const m of [ph.bodies, ph.furn]) for (const [, u] of m) zOf.set(u.b, u.z ?? 0.3); for (const g of cage.food.G) zOf.set(g.b, g.z); for (const t of cage.treats) zOf.set(t.u.b, t.u.z);
      for (let b = ph.world.getBodyList(); b; b = b.getNext()) { const z = zOf.get(b) ?? 0.3, known = zOf.has(b), dyn = b.isDynamic(); if (!known && !dyn) continue; c.strokeStyle = !b.isAwake() && dyn ? '#8fa3b8' : COL[b.getType()]; c.fillStyle = c.strokeStyle + '22'; c.lineWidth = 2.5; for (let f = b.getFixtureList(); f; f = f.getNext()) { const s = f.getShape(), T = b.getTransform(), w = (v) => { const q = T.q, x = q.c * v.x - q.s * v.y + T.p.x, y = q.s * v.x + q.c * v.y + T.p.y; return P(x * PX, y * PX, z); }; c.beginPath(); if (s.getType() === 'circle') { const q = w(s.getCenter?.() || s.m_p), r = s.getRadius() * PX * q[2]; c.arc(q[0], q[1], r, 0, TAU); c.moveTo(q[0], q[1]); const e = w({ x: (s.m_p?.x || 0) + s.getRadius(), y: s.m_p?.y || 0 }); c.lineTo(e[0], e[1]); } else (s.m_vertices || []).forEach((v, i) => { const q = w(v); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); if (s.getType() === 'polygon') c.closePath(); c.fill(); c.stroke(); } }
      c.strokeStyle = 'rgba(61,220,151,.7)'; c.lineWidth = 2; for (const z of [0.05, 0.3, 0.7]) { c.beginPath(); for (let x = 0; x <= cage.W; x += 20) { const q = P(x, -cage.ter.at(x, z), z); if (x) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); } c.stroke(); }
    }
    if (on.pts) for (const it of cage.home.items) { // entradas, asientos, superficies y dónde se coloca quien lo usa
      if (!it.on || it.x == null) continue; const d = ITEM[it.id], s = shapeOf(it.id), [vx, vy] = cage.vis(it), z = it.z ?? d.z; const dot = (x, y, col, t) => { const q = P(x, y, z); c.fillStyle = col; c.beginPath(); c.arc(q[0], q[1], 7, 0, TAU); c.fill(); if (t) text(t, q[0], q[1] - 12, col); }; const by = d.mount === 'floor' ? cage.ground(it.x, z) : vy;
      if (s.door) { dot(vx + s.door.x, by - 6, '#4cc9f0', 'puerta'); const a = P(vx + s.door.x - s.door.w / 2, by, z), b = P(vx + s.door.x + s.door.w / 2, by, z); c.strokeStyle = '#4cc9f0'; c.lineWidth = 5; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
      if (d.cat === 'tunel') { const w = s.surf?.hw ?? d.w / 2; for (const k of [-1, 1]) dot(vx + k * w, by - 30, '#4cc9f0', k < 0 ? 'boca A' : 'boca B'); if (s.front) dot(vx + s.front.x, by - 30, '#4cc9f0', 'boca C'); }
      if (s.surf) { c.strokeStyle = '#f9c74f'; c.lineWidth = 4; c.beginPath(); for (let k = -10; k <= 10; k++) { const x = (k / 10) * s.surf.hw, q = P(vx + x, by - (s.surf.f ? s.surf.f(x) : s.surf.h), z); if (k > -10) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); } c.stroke(); }
      if (d.ai.length) dot(vx, by - (s.lo ? -s.lo : 0), '#b5e48c', `${it.id}: ${d.ai.join('/')}${cage.users(it.uid).length ? ' · ' + cage.users(it.uid).length + ' dentro' : ''}`);
    }
    if (on.ai) for (const a of cage.actors) { const q = P(a.X, a.Y, a.Z), g = a.plan.find((s) => s.k === 'go'); if (g && g.x != null) { const t = P(g.x, cage.surfaceY(g.x, g.z ?? a.z), g.z ?? a.z); c.strokeStyle = '#ffb703'; c.setLineDash([12, 9]); c.lineWidth = 3; c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(t[0], t[1]); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(t[0], t[1], 9, 0, TAU); c.stroke(); }
      c.strokeStyle = '#ff5d8f'; c.lineWidth = 2; c.strokeRect(q[0] - 52 * a.k, q[1] - 104 * a.k, 104 * a.k, 104 * a.k); text(`${a.run.name} · ${a.mode} · ${a.level}${a.inside ? ' · dentro' : ''}`, q[0], q[1] - 158 * a.k, '#ffd6e0'); text(`${a.goalName || '—'} → ${a.want}${a.mix.cut ? ' (mezcla)' : ''}`, q[0], q[1] - 136 * a.k, '#caffbf'); text(a.plan.slice(0, 4).map((s) => s.pose || s.k).join(' › ') || 'sin plan', q[0], q[1] - 114 * a.k, '#bde0fe'); }
    c.restore();
  };
}
