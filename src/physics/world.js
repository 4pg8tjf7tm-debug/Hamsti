// Mundo físico (Planck/Box2D) a paso fijo de 1/60 s. El teléfono ES la jaula: la gravedad llega ya filtrada desde los sensores.
// Tres clases de cosas: sueltas (cuerpo dinámico), apoyadas (pesan, se asientan sobre el lecho y caen si se quedan sin suelo) y ancladas (pared y techo).
// La jaula tiene fondo: dos cosas solo chocan si coinciden también en profundidad.
import { World, Vec2, Box, Circle, Chain, Polygon, Edge, MouseJoint, RevoluteJoint, Settings } from 'planck';
import { ROWS, CHUNK, DX } from './terrain.js';
import { ITEM } from '../data/items.js';
import { shapeOf } from '../data/shapes.js';
import { clamp } from '../core/math.js';
export const PX = 100, STEP = 1 / 60, G = 24;
// Un golpe suave recibe además un paso entero de gravedad: por debajo de g·dt/(1−rebote) la pelota recuperaría siempre la misma
// velocidad y temblaría sin fin. El umbral de rebote del motor queda por encima de ese punto, y así todo acaba en reposo.
Settings.velocityThreshold = (G / 60 / (1 - Math.max(0.5, ...Object.values(ITEM).map((d) => d.phys?.b || 0)))) * 1.15;
const ROLL = 0.02; // resistencia del serrín a rodar, en partes de la gravedad
const C = { wall: 1, item: 2, ham: 4, g0: 8, plat: 64, furn: 128, row: 256, treat: 4096 }; const ALLG = 56;
const V = (x, y) => new Vec2(x / PX, y / PX);
/** pieza vista en espejo, para los objetos que miran al centro de la jaula */
const flipPart = (p) => (p.p ? { ...p, p: p.p.map(([x, y]) => [-x, y]).reverse() } : { ...p, x: -p.x, a: -(p.a || 0) });
const fixt = (b, parts, o0) => parts.map((p) => { const o = p.o ? { ...o0, ...p.o } : o0;
  if (p.k === 'c') return b.createFixture(new Circle(V(p.x, p.y), p.r / PX), o); if (p.k === 'box') return b.createFixture(new Box(p.w / 2 / PX, p.h / 2 / PX, V(p.x, p.y), p.a || 0), o);
  if (p.k === 'poly') return b.createFixture(new Polygon(p.p.map((q) => V(q[0], q[1]))), o); return b.createFixture(new Chain(p.p.map((q) => V(q[0], q[1])), false), o); });

export class Physics {
  constructor(terrain) {
    this.ter = terrain; this.W = terrain.W; this.world = new World({ gravity: new Vec2(0, G), allowSleep: true }); this.bodies = new Map(); this.furn = new Map(); this.hams = new Set(); this.grains = new Set(); this.H = 900; this.hits = []; this.tick = 0; this.gx = 0; this.gy = 1; this.alpha = 1; this.mouse = null; this.plats = [];
    this.walls = this.world.createBody(); this.walls.setUserData({ kind: 'wall' }); this.ground = this.world.createBody(); this.ground.setUserData({ kind: 'ground' }); this.gfix = Array.from({ length: ROWS }, () => []); this.built = Array.from({ length: ROWS }, () => []); this.buildWalls(); this.buildGround(true);
    this.world.on('pre-solve', (c) => {
      const fa = c.getFixtureA(), fb = c.getFixtureB(), A = fa.getBody().getUserData(), B = fb.getBody().getUserData(); if (!A || !B) return;
      if (A.kind === 'plat' || B.kind === 'plat') { // plataforma: se atraviesa desde abajo y sostiene desde arriba
        const o = A.kind === 'plat' ? fb : fa, u = o.getBody().getUserData(), p = (A.kind === 'plat' ? A : B).p, bd = o.getBody(), q = bd.getPosition(), r = u.kind === 'ham' ? 46 * u.a.k : u.r || 20; if (q.y * PX > p.y - r * 0.35 || bd.getLinearVelocity().y < -0.4) c.setEnabled(false); return; }
      if (A.z !== undefined && B.z !== undefined) {
        if (Math.abs(A.z - B.z) > A.dz + B.dz) { c.setEnabled(false); return; }
        const h = A.kind === 'ham' ? A : B.kind === 'ham' ? B : null, o = h === A ? B : A; if (h && o.it && (h.use === o.it.uid || h.ghost || (o.bowl && !h.free))) { c.setEnabled(false); return; } if (h && o.kind === 'ham' && (h.ghost || o.ghost || (!h.free && !o.free))) c.setEnabled(false); /* andando se apartan solos: Actor.apart */ }
    });
    this.world.on('post-solve', (c, imp) => { const n = imp.normalImpulses?.[0] || 0; if (n < 0.12) return; const A = c.getFixtureA().getBody(), B = c.getFixtureB().getBody(), a = A.getUserData(), b = B.getUserData(); if (a?.kind === 'grain' || b?.kind === 'grain') { if (n > 0.03) this.tick % 3 || this.hits.push({ a, b, n, grain: true }); return; } const m = A.isDynamic() ? A : B; const p = m.getPosition(); this.hits.push({ a, b, n, x: p.x * PX, y: p.y * PX }); });
  }
  setHeight(H) { if (Math.abs(H - this.H) < 2) return; this.H = H; this.buildWalls(); }
  buildWalls() { const b = this.walls; for (let f = b.getFixtureList(); f;) { const n = f.getNext(); b.destroyFixture(f); f = n; } const o = { friction: 0.35, restitution: 0.2, filterCategoryBits: C.wall }, T = 3, w = this.W / PX, h = this.H / PX; b.createFixture(new Box(T, h + 4, new Vec2(-T + 0.16, -h / 2), 0), o); b.createFixture(new Box(T, h + 4, new Vec2(w + T - 0.16, -h / 2), 0), o); b.createFixture(new Box(w, T, new Vec2(w / 2, -h - T + 0.1), 0), o); b.createFixture(new Box(w, T, new Vec2(w / 2, T - 0.1), 0), o); }
  /** solo se rehacen los tramos de suelo que han cambiado, y los que se apoyan en ellos despiertan */
  buildGround(all) {
    const t = this.ter; for (let r = 0; r < ROWS; r++) for (let k = 0; k < t.chunks; k++) {
      if (!all && !t.dirty[r][k]) continue; t.dirty[r][k] = 0; const i0 = k * CHUNK, i1 = Math.min(t.n - 1, i0 + CHUNK), h = t.h[r], old = this.built[r][k]; if (!all && old) { let d = 0; for (let i = i0; i <= i1; i++) d = Math.max(d, Math.abs(h[i] - old[i - i0])); if (d < 0.5) continue; }
      if (this.gfix[r][k]) this.ground.destroyFixture(this.gfix[r][k]); const v = []; for (let i = i0; i <= i1; i++) v.push(new Vec2((i * DX) / PX, -h[i] / PX)); const s = new Chain(v, false); if (i0 > 0) s.setPrevVertex(new Vec2(((i0 - 1) * DX) / PX, -h[i0 - 1] / PX)); if (i1 < t.n - 1) s.setNextVertex(new Vec2(((i1 + 1) * DX) / PX, -h[i1 + 1] / PX));
      this.gfix[r][k] = this.ground.createFixture(s, { friction: 0.85, restitution: 0.05, filterCategoryBits: C.row << r }); this.built[r][k] = Array.from(h.slice(i0, i1 + 1)); if (!all) { const a = (i0 * DX - 90) / PX, b = (i1 * DX + 90) / PX; for (let q = this.world.getBodyList(); q; q = q.getNext()) if (q.isDynamic() && !q.isAwake()) { const x = q.getPosition().x; if (x > a && x < b && q.getUserData()?.row === r) q.setAwake(true); } } }
  }
  setPlats(L) { const k = JSON.stringify(L); if (k === this.platK) return; this.platK = k; for (const b of this.plats) this.world.destroyBody(b); this.plats = L.map((p) => { const b = this.world.createBody(); b.createFixture(new Edge(V(p.a, p.y), V(p.b, p.y)), { friction: 0.8, filterCategoryBits: C.plat }); b.setUserData({ kind: 'plat', p }); return b; }); }
  mask(u) { const row = C.row << u.row; if (u.kind === 'grain') return C.wall | C.item | C.furn | C.plat | row | (C.g0 << u.lane); if (u.kind === 'treat') return C.wall | C.item | C.furn | C.plat | C.treat | row; if (u.kind === 'item') return C.wall | C.item | C.ham | ALLG | C.plat | C.furn | C.treat | row; if (u.kind === 'ham') return u.free ? C.wall | C.item | C.ham | C.plat | C.furn | row : C.wall | C.item | C.ham; return 0xffff; }
  cat(u) { return u.kind === 'grain' ? C.g0 << u.lane : u.kind === 'treat' ? C.treat : u.kind === 'item' ? C.item : u.kind === 'ham' ? C.ham : C.furn; }
  refilter(u) { for (let f = u.b.getFixtureList(); f; f = f.getNext()) f.setFilterData({ groupIndex: 0, categoryBits: this.cat(u), maskBits: this.mask(u) }); }
  setZ(u, z) { u.z = z; const r = this.ter.row(z); if (r !== u.row) { u.row = r; this.refilter(u); u.b.setAwake(true); } }
  /** hueco libre más cercano a x para algo de radio r: nada aparece nunca dentro de otra cosa */
  clearX(x, y, z, r, dz) {
    const busy = (q) => { for (const [, u] of this.bodies) { const p = u.b.getPosition(); if (Math.abs(u.z - z) < u.dz + dz && Math.abs(p.x * PX - q) < u.r + r + 6 && (y == null || Math.abs(p.y * PX - y) < u.r + r)) return true; } for (const [, u] of this.furn) if (u.sh.parts.length && !u.sh.tube && Math.abs(u.z - z) < u.dz + dz && Math.abs(u.x - q) < u.sh.base * 1.15 + r && (y == null || Math.abs(u.y - 80 - y) < 80 + r)) return true; return false; };
    for (let d = 0; d < this.W; d += 34) for (const q of d ? [x + d, x - d] : [x]) if (q > r + 24 && q < this.W - r - 24 && !busy(q)) return q; return x;
  }
  /** objeto suelto */
  add(it) {
    const d = ITEM[it.id], q = d.phys, sh = shapeOf(it.id); if (!q || this.bodies.has(it.uid)) return this.bodies.get(it.uid); const z = it.z ?? d.z, x = this.clearX(clamp(it.x ?? this.W / 2, 50, this.W - 50), it.y ?? null, z, sh.r, sh.dz), y = it.y ?? -this.ter.at(x, z) - sh.lo - 2, round = q.s === 'c';
    const b = this.world.createBody({ type: 'dynamic', position: V(x, y), angle: it.a || 0, linearDamping: round ? 0.12 : 0.25, angularDamping: round ? 0.35 : 0.9, bullet: true }), u = { kind: 'item', it, sh, b, z, dz: sh.dz, vz: 0, row: this.ter.row(z), r: sh.r, px: x, py: y, pa: it.a || 0, bowl: d.uniq === 'bowl' };
    const o = { density: 1, friction: q.f, restitution: q.b, filterCategoryBits: C.item, filterMaskBits: this.mask(u) }; const F = fixt(b, sh.parts, o); if (q.s === 'skate') for (const f of F.slice(1)) f.setFriction(0.03);
    // la masa sale de la densidad del catálogo; el centro de gravedad, de la forma real
    const M = q.d * (round ? Math.PI * (q.r / PX) ** 2 : (q.w * (q.s === 'skate' ? 40 : q.h)) / PX / PX), md = { mass: 0, center: new Vec2(), I: 0 }; b.getMassData(md); const s = M / md.mass; if (u.bowl) md.center.y = Math.max(md.center.y, (sh.lo - 9) / PX); // los cuencos llevan el peso en la base
    b.setMassData({ mass: M, center: md.center, I: md.I * s }); u.m = M; b.setUserData(u); this.bodies.set(it.uid, u); return u;
  }
  /** mueble apoyado en el lecho: se mueve por su propio peso (ver settle) y empuja lo que tenga encima */
  addFurn(it, flip = 1) {
    const d = ITEM[it.id], sh = shapeOf(it.id); let u = this.furn.get(it.uid); if (u) return u; const z = d.z, s = this.support(it.x, z, sh.base), y = it.fy ?? -s.h + 5, b = this.world.createBody({ type: 'kinematic', position: V(it.x, y), angle: s.a });
    u = { kind: 'furn', it, sh, b, z, dz: sh.dz, flip, row: this.ter.row(z), x: it.x, y, a: s.a, vx: 0, vy: 0, va: 0, px: it.x, py: y, pa: s.a, ver: -1, still: 0 }; if (sh.parts.length) fixt(b, flip < 0 ? sh.parts.map(flipPart) : sh.parts, { friction: 0.7, restitution: 0.12, filterCategoryBits: C.furn, filterMaskBits: 0xffff }).forEach((f, i) => f.setUserData(sh.parts[i].tag || null)); b.setUserData(u); this.furn.set(it.uid, u); return u;
  }
  /** colgante: un péndulo de verdad, con su peso al final de la cuerda */
  addHang(it, len) {
    const d = ITEM[it.id], sh = shapeOf(it.id), top = -this.H; let u = this.furn.get(it.uid); if (u && Math.abs(u.ax - it.x) < 0.5 && Math.abs(u.top - top) < 2 && Math.abs(u.len - len) < 2) return u; if (u) { this.world.destroyBody(u.b); this.furn.delete(it.uid); }
    const b = this.world.createBody({ type: 'dynamic', position: V(it.x, top + len), linearDamping: 0.3, angularDamping: 0.6, bullet: true }); u = { kind: 'item', hang: true, fixed: true, it, sh, b, z: d.z, dz: sh.dz, row: this.ter.row(d.z), r: sh.r, x: it.x, y: top + len, a: 0, ax: it.x, top, len, px: it.x, py: top + len, pa: 0, m: sh.m };
    fixt(b, sh.parts, { density: 1, friction: 0.5, restitution: 0.35, filterCategoryBits: C.item, filterMaskBits: this.mask(u) }); b.setMassData({ mass: sh.m, center: new Vec2(), I: sh.m * 0.12 }); b.setUserData(u); this.world.createJoint(new RevoluteJoint({ enableLimit: true, lowerAngle: -1.25, upperAngle: 1.25 }, this.walls, b, V(it.x, top))); this.furn.set(it.uid, u); return u;
  }
  /** pieza anclada a la pared (canasta, repisa): no se mueve, pero se puede golpear */
  addFixed(it, y) { const sh = shapeOf(it.id); let u = this.furn.get(it.uid); if (!sh.parts.length) return; if (u && Math.abs(u.x - it.x) < 1 && Math.abs(u.y - y) < 1) return; if (u) this.world.destroyBody(u.b); const b = this.world.createBody({ position: V(it.x, y) }); u = { kind: 'furn', fixed: true, it, sh, b, z: ITEM[it.id].cz ?? ITEM[it.id].z, dz: sh.dz, x: it.x, y, a: 0, px: it.x, py: y, pa: 0 }; const F = fixt(b, sh.parts, { friction: 0.4, restitution: 0.45, filterCategoryBits: C.furn }); F.forEach((f, i) => f.setUserData(sh.parts[i].tag || null)); b.setUserData(u); this.furn.set(it.uid, u); }
  remove(uid) { const u = this.bodies.get(uid) || this.furn.get(uid); if (!u) return; if (this.mouse?.getBodyB() === u.b) this.release(); this.world.destroyBody(u.b); this.bodies.delete(uid); this.furn.delete(uid); for (let q = this.world.getBodyList(); q; q = q.getNext()) if (q.isDynamic()) q.setAwake(true); }
  addGrain(x, y, z, o = {}) { const b = this.world.createBody({ type: 'dynamic', position: V(x, y), linearVelocity: V(o.vx || 0, o.vy || 0), angle: o.a ?? Math.random() * 6, angularVelocity: o.w || 0, linearDamping: 0.15, angularDamping: 1.6, bullet: false }), u = { kind: 'grain', b, z, dz: 0.03, lane: o.lane ?? (Math.random() * 3) | 0, k: o.k ?? (Math.random() * 7) | 0, v: o.v || 0, row: this.ter.row(z), r: 8.2, px: x, py: y, pa: 0, t: 0 }; b.createFixture(new Circle(u.r / PX), { density: 0.6, friction: 0.75, restitution: 0.08, filterCategoryBits: this.cat(u), filterMaskBits: this.mask(u) }); b.setUserData(u); this.grains.add(u); return u; }
  addTreat(id, x, y, z, vx, vy) { const d = ITEM[id], r = Math.min(d.w, d.h) * 0.42, b = this.world.createBody({ type: 'dynamic', position: V(x, y), linearVelocity: V(vx, vy), angularVelocity: Math.random() * 8 - 4, linearDamping: 0.1, angularDamping: 0.8, bullet: true }), u = { kind: 'treat', id, b, z, dz: 0.03, row: this.ter.row(z), r, px: x, py: y, pa: 0, t: 0 }; b.createFixture(new Circle(r / PX), { density: 0.5, friction: 0.9, restitution: 0.22, filterCategoryBits: C.treat, filterMaskBits: this.mask(u) }); b.setUserData(u); return u; }
  destroy(u) { this.world.destroyBody(u.b); this.grains.delete(u); }

  // ---------- hámsteres ----------
  /** cuatro círculos ajustados a cadera, barriga, pecho y cabeza: siguen a la postura y giran con el cuerpo */
  addHam(a) { const m = 1.05 * a.k * a.k, b = this.world.createBody({ type: 'dynamic', position: V(a.x, a.y - 44 * a.k), fixedRotation: true, linearDamping: 0, angularDamping: 0.7, bullet: true, allowSleep: false, gravityScale: 0 }), u = { kind: 'ham', a, b, z: a.z, dz: 0.07, row: this.ter.row(a.z), free: false, ghost: false, use: null, px: a.x, py: a.y, pa: 0, m }; for (let i = 0; i < 4; i++) b.createFixture(new Circle(0.36 * a.k), { density: 1, friction: 0.35, restitution: 0.12, filterCategoryBits: C.ham, filterMaskBits: this.mask(u) }); b.setMassData({ mass: m, center: new Vec2(0, 0), I: m * 0.16 * a.k * a.k }); b.setUserData(u); this.hams.add(u); return u; }
  removeHam(u) { this.world.destroyBody(u.b); this.hams.delete(u); }
  fitHam(u, c) { let f = u.b.getFixtureList(); for (let i = 0; i < 4 && f; i++, f = f.getNext()) { const s = f.getShape(); s.m_p.x = c[i][0] / PX; s.m_p.y = c[i][1] / PX; s.m_radius = c[i][2] / PX; } }
  /** suelto (se cae, rueda, cuelga) o con el control de sus patas */
  freeHam(u, on, roll) { u.free = on; u.b.setGravityScale(on ? 1 : 0); u.b.setFixedRotation(!on || !roll); if (!on) { u.b.setAngularVelocity(0); u.b.setTransform(u.b.getPosition(), 0); } u.b.setMassData({ mass: u.m, center: new Vec2(0, 0), I: u.m * 0.16 * u.a.k * u.a.k }); this.refilter(u); u.b.setAwake(true); }

  // ---------- fuerzas ----------
  setGravity(gx, gy) { this.gx = gx; this.gy = gy; const g = this.world.getGravity(), X = gx * G, Y = gy * G; if (Math.abs(g.x - X) + Math.abs(g.y - Y) > 0.35) { this.wake(); this.world.setGravity(new Vec2(X, Y)); } }
  wake() { for (let b = this.world.getBodyList(); b; b = b.getNext()) if (b.isDynamic()) b.setAwake(true); }
  shake(ax, ay) { for (let b = this.world.getBodyList(); b; b = b.getNext()) { const u = b.getUserData(); if (!b.isDynamic() || (u?.kind === 'ham' && !u.free)) continue; const m = b.getMass(); b.applyLinearImpulse(new Vec2(ax * m, ay * m), b.getWorldCenter(), true); } }
  grab(u, x, y) { this.release(); this.mouse = this.world.createJoint(new MouseJoint({ maxForce: 280 * Math.max(0.25, u.b.getMass()), frequencyHz: 6, dampingRatio: 0.9 }, this.walls, u.b, V(x, y))); u.held = true; this.hu = u; u.b.setAwake(true); }
  drag(x, y) { this.mouse?.setTarget(V(clamp(x, 24, this.W - 24), clamp(y, -this.H + 24, -8))); }
  release() { if (this.mouse) { this.world.destroyJoint(this.mouse); this.mouse = null; } if (this.hu) { this.hu.held = false; this.hu = null; } }
  push(u, ix, iy, at) { u.b.setAwake(true); u.b.applyLinearImpulse(new Vec2(ix * u.b.getMass(), iy * u.b.getMass()), at || u.b.getWorldCenter(), true); }

  /** aire en movimiento: empuja más a lo que pesa poco */
  wind(u, a) { const m = u.b.getMass(); u.b.applyForceToCenter(new Vec2(a * Math.min(m, 0.09 + m * 0.3) , 0), true); }

  // ---------- muebles apoyados ----------
  /** Dónde descansa una base plana sobre el relieve: la recta más baja que deja el centro de gravedad entre dos puntos de contacto */
  support(x, z, half) {
    const n = 8, L = []; for (let i = -n; i <= n; i++) L.push([(i / n) * half, this.ter.at(clamp(x + (i / n) * half, 0, this.W), z)]); const top = (s) => { let m = -1e9; for (const p of L) m = Math.max(m, p[1] - s * p[0]); return m; }; let a = -0.9, b = 0.9; for (let i = 0; i < 26; i++) { const p = a + (b - a) / 3, q = b - (b - a) / 3; if (top(p) < top(q)) b = q; else a = p; } const s = (a + b) / 2; return { h: top(s), a: -Math.atan(s), s };
  }
  settle(u, h) {
    const it = u.it; if (u.fixed) return; if (it.x !== u.tx) { u.tx = it.x; u.ver = -1; } const goX = it.x - u.x; if (u.ver !== this.ter.ver || u.moving) { u.ver = this.ter.ver; u.sup = this.support(u.x, u.z, u.sh.base); } const s = u.sup, ty = -s.h + 5, lim = u.sh.lim ?? 0.22, ta = clamp(s.a, -lim, lim); let vx = 0;
    // demasiada pendiente: resbala cuesta abajo hasta encontrar un sitio estable
    if (Math.abs(s.s) > 0.34 && !it.held && Math.abs(goX) < 1) { const nx = clamp(it.x - Math.sign(s.s) * 46 * h, u.sh.base + 20, this.W - u.sh.base - 20); if (this.canSlide?.(it, nx)) { it.x = nx; vx = (nx - u.x) / h; } } else if (Math.abs(goX) > 0.01) vx = clamp(goX / h, -5200, 5200);
    if (u.y < ty - 0.6) { u.vy = Math.min(1900, u.vy + G * PX * this.gy * h); if (u.y + u.vy * h >= ty) { const v = u.vy; u.vy = (ty - u.y) / h; if (v > 130) this.hits.push({ a: u, b: null, n: v / 160, x: u.x, y: u.y, land: true }); u.nv = v > 260 ? -v * 0.13 : 0; } } else u.vy = u.nv ? u.nv : clamp((ty - u.y) * 14, -340, 340); if (u.nv && u.vy !== u.nv) { /* este paso termina de tocar suelo */ } else u.nv = 0;
    const da = ta - u.a; u.va += (da * 90 - u.va * 15) * h; const move = Math.abs(vx) > 0.5 || Math.abs(u.vy) > 0.5 || Math.abs(u.va) > 0.004 || Math.abs(da) > 0.002; u.moving = move; if (!move) { if (u.live) { u.live = false; u.b.setLinearVelocity(new Vec2(0, 0)); u.b.setAngularVelocity(0); } u.vy = u.va = 0; return; } u.live = true; u.vx = vx; u.b.setLinearVelocity(new Vec2(vx / PX, u.vy / PX)); u.b.setAngularVelocity(u.va);
  }

  /** un paso fijo */
  step() {
    const h = STEP; this.tick++; if (this.tick % 4 === 0) this.buildGround();
    let fast = false; /* la detección continua solo hace falta si algo recorre en un paso buena parte de su tamaño */ for (let b = this.world.getBodyList(); b; b = b.getNext()) { const u = b.getUserData(); if (!u || u.px === undefined) continue; if (!fast && b.isDynamic() && b.isAwake()) { const v = b.getLinearVelocity(), r = (u.thin || u.r || 20) / PX, m = Math.hypot(v.x, v.y) + Math.abs(b.getAngularVelocity()) * r * 0.5; if (m * h > r * (u.kind === 'grain' ? 0.7 : 0.3)) fast = true; } const p = b.getPosition(); u.px = p.x * PX; u.py = p.y * PX; u.pa = b.getAngle(); }
    for (const [, u] of this.furn) this.settle(u, h); this.rollStart(); this.world.setContinuousPhysics(fast); this.world.step(h, 8, 4); this.rolling(h); for (const [, u] of this.furn) if (u.live) { const p = u.b.getPosition(); u.x = p.x * PX; u.y = p.y * PX; u.a = u.b.getAngle(); }
    for (const [, u] of this.bodies) if (u.vz) { const z0 = u.z; this.setZ(u, clamp(u.z + u.vz * h, 0.05, 0.92)); if (u.sh?.basin) for (const g of this.grains) if (g.bowl === u.it.uid && !g.taken) this.setZ(g, g.z + u.z - z0); /* el cuenco se lleva lo que tiene dentro */ u.vz *= Math.exp(-3.2 * h); if (Math.abs(u.vz) < 0.004) u.vz = 0; u.it.z = u.z; }
    // red de seguridad: nada puede quedar fuera, bajo tierra ni con una velocidad absurda
    for (let b = this.world.getBodyList(); b; b = b.getNext()) { if (!b.isDynamic() || !b.isAwake()) continue; const u = b.getUserData(), p = b.getPosition(), w = this.W / PX; if (!(p.x > 0.05 && p.x < w - 0.05 && p.y < 0.2 && p.y > -this.H / PX - 0.3)) { b.setTransform(new Vec2(clamp(p.x || w / 2, 0.7, w - 0.7), clamp(p.y || -3, -this.H / PX + 0.8, -this.ter.at((p.x || 9) * PX, u?.z) / PX - 0.7)), b.getAngle() || 0); b.setLinearVelocity(new Vec2(0, 0)); this.saved = (this.saved || 0) + 1; } else if (u?.row !== undefined && !(u.kind === 'ham' && !u.free)) { const gy = -this.ter.rowAt(u.row, p.x * PX) / PX; if (p.y > gy + 0.02) { b.setTransform(new Vec2(p.x, gy - (u.r || 20) / PX * 0.9), b.getAngle()); b.setLinearVelocity(new Vec2(b.getLinearVelocity().x * 0.5, 0)); } } const v = b.getLinearVelocity(), sp = v.length(); if (sp > 30) b.setLinearVelocity(new Vec2(v.x * 30 / sp, v.y * 30 / sp)); }
  }
  touching(b, o) { for (let e = b.getContactList(); e; e = e.next) if (e.other === o && e.contact.isTouching() && e.contact.isEnabled()) return true; return false; }
  /** las bolas que tocan el serrín pierden velocidad poco a poco hasta pararse */
  rolling(h) { const cut = ROLL * G * h; for (const [, u] of this.bodies) { const b = u.b; if (!u.sh.round || !b.isAwake() || !this.touching(b, this.ground)) continue; const v = b.getLinearVelocity(), l = v.length(); if (l > 1.2 || l === 0) continue; const k = Math.max(0, 1 - cut / l); b.setLinearVelocity(new Vec2(v.x * k, v.y * k)); b.setAngularVelocity(b.getAngularVelocity() * k); } }
  /** con el móvil inclinado, lo redondo sale solo de los hoyitos de la viruta en vez de quedarse dormido en ellos */
  rollStart() { const t = this.gx / Math.max(0.17, this.gy); if (Math.abs(t) < 0.045) return; const s = Math.sign(t); for (const [, u] of this.bodies) { if (!u.sh.round || u.held) continue; const b = u.b, v = b.getLinearVelocity(); if (v.x * s > 1.5 || (!b.isAwake() && u.wallT > 20)) continue; u.wallT = Math.abs(v.x) < 0.02 ? (u.wallT || 0) + 1 : 0; if (u.wallT > 40) continue; b.applyForceToCenter(new Vec2(s * Math.min(5, 2.4 + Math.abs(t) * 12) * b.getMass(), 0), true); } if (Math.abs(t - (this.lt || 0)) > 0.05) { this.lt = t; for (const [, u] of this.bodies) u.wallT = 0; } }
  /** posición para dibujar: entre el paso anterior y el actual */
  view(u, al = this.alpha) { const p = u.b.getPosition(), k = 1 - al; let da = u.b.getAngle() - u.pa; return [u.px * k + p.x * PX * al, u.py * k + p.y * PX * al, u.pa + da * al]; }
  sync() { for (const [, u] of this.bodies) { const p = u.b.getPosition(), i = u.it; i.x = p.x * PX; i.y = p.y * PX; i.a = u.b.getAngle(); i.z = u.z; } }
  pos(u) { const p = u.b.getPosition(); return [p.x * PX, p.y * PX]; }
  speed(u) { return u.b.getLinearVelocity().length() * PX; }
}
export { Vec2 };
