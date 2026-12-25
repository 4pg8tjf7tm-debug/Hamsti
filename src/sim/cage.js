// La jaula viva: una física, el lecho, los objetos, la comida y de uno a cinco hámsteres. No dibuja nada.
// La simulación avanza a pasos fijos de 1/60 s; lo que se dibuja se interpola entre los dos últimos pasos.
import { clamp, rand, approach } from '../core/math.js';
import { ITEM } from '../data/items.js';
import { CFG, H as HOUR, DAY } from '../data/config.js';
import { cageOf } from '../data/cages.js';
import { shapeOf } from '../data/shapes.js';
import { Terrain } from '../physics/terrain.js';
import { Physics, STEP, PX, Vec2 } from '../physics/world.js';
import { Particles } from '../art/fx.js';
import { cageFx, capOf, stepNeeds, stepStrain, autoCare, accumulate } from './needs.js';
import { hourOf } from './daynight.js';
import { clock } from '../core/clock.js';
import { emit } from '../core/bus.js';
import { Actor } from './actor.js';
import { Food } from './food.js';
import { Hoops } from './hoop.js';
const SHELF = { w: 520, y: 372, run: 330 };

export class Cage {
  /** io: {sound(id,opts), tilt, mic, haptic(ms)} */
  constructor(game, io) {
    this.g = game; this.io = io; const home = (this.home = game.home); this.def = cageOf(home); this.W = this.def.W; this.t = 0; this.H = 900; this.acc = 0; this.alpha = 1; this.deep = home.items.some((i) => i.id === 'deep' && i.on);
    this.ter = new Terrain(this.W, this.deep ? 172 : 124, this.def.prof, home.sub); this.phys = new Physics(this.ter); this.phys.canSlide = (it, x) => this.fits(it, x); this.fx = new Particles(); this.st = {}; this.treats = []; this.spots = []; this.pour = null; this.fxc = cageFx(home); this.slow = 0; this.robot = null; this.gx = 0; this.gy = 1; this.lastShakeT = 0; this.curio = {}; this.known = {}; this.claims = new Map(); this.actors = []; this.food = new Food(this); this.hoops = new Hoops(this);
    if (home.moved) { delete home.moved; this.tidy(); } this.rebuild(true); for (let i = 0; i < 60; i++) this.phys.step(); for (const it of this.fxc.bowls) this.food.settleIn(it); this.food.loose(home.crumbs); for (let i = 0; i < 50; i++) this.phys.step(); this.phys.sync(); this.food.count(); this.phys.hits.length = 0; this.syncHams(); this.syncSpots(true);
  }
  get now() { return clock.now(); }
  /** el hámster elegido; si no hay, el primero */
  get actor() { const u = this.g.run?.uid; return this.actors.find((a) => a.uid === u) || this.actors[0] || null; }
  actorOf(uid) { return this.actors.find((a) => a.uid === uid) || null; }
  syncHams() { const H = this.home.hams; for (const a of [...this.actors]) if (!H.includes(a.run)) { a.leave(); this.actors.splice(this.actors.indexOf(a), 1); } for (const h of H) if (!this.actorOf(h.uid)) { h.px = this.freeHam(h.px); this.actors.push(new Actor(this, h)); } }
  /** sitio para uno más, lejos de los que ya están */
  freeHam(x) { const far = (q) => Math.min(999, ...this.actors.map((a) => Math.abs(a.x - q))); if (x != null && far(x) > 130) return x; let b = this.W / 2, m = -1; for (let i = 0; i < 24; i++) { const q = rand(140, this.W - 140), d = far(q); if (d > m) { m = d; b = q; } } return Math.round(b); }
  state(uid) { return (this.st[uid] ||= { t: 0, spin: 0, speed: 0, squeeze: 0, swing: 0, vs: 0, angle: 0.16, on: 0, lid: 0, wob: 0 }); }
  sound(id, o) { this.io.sound?.(id, o); }
  on(cat) { return this.home.items.filter((i) => i.on && ITEM[i.id].cat === cat); }
  withVerb(v) { return this.home.items.filter((i) => i.on && ITEM[i.id].ai.includes(v)); }
  item(uid) { return this.home.items.find((i) => i.uid === uid) || null; }

  // ---------- turnos: un accesorio individual, un usuario ----------
  seats(it) { const s = shapeOf(it.id); return s.seats || (s.single || ITEM[it.id].cat === 'bebedero' ? 1 : 9); }
  users(uid) { return [...this.claims].filter(([, u]) => u === uid).map(([a]) => a); }
  canUse(it, a) { return this.users(it.uid).filter((o) => o !== a).length < this.seats(it); }
  claim(it, a) { if (!this.canUse(it, a)) return false; this.claims.set(a, it.uid); return true; }
  unclaim(a) { this.claims.delete(a); }

  // ---------- plataformas ----------
  /** todas las plataformas con su rampa: las de obra y la repisa comprada. `rx, ry`: pie de la rampa; `x1`: borde por el que se llega */
  plats() {
    const sh = this.home.items.filter((i) => i.on && i.id === 'shelf' && i.x != null), key = this.ter.base + '|' + sh.map((i) => i.uid + i.x).join(); if (key === this.platKey) return this.platL; this.platKey = key; const L = [];
    for (const p of this.def.plats) L.push({ id: p.id, a: p.x - p.w / 2, b: p.x + p.w / 2, h: p.y, side: p.side, run: p.run, from: p.from }); for (const i of sh) { const left = i.x > this.W / 2 - 60; L.push({ id: i.uid, it: i, a: i.x - SHELF.w / 2, b: i.x + SHELF.w / 2, h: SHELF.y, side: left ? -1 : 1, run: SHELF.run, from: 'g' }); }
    for (const p of L) { p.y = -(this.ter.base + p.h); p.x1 = p.side > 0 ? p.b : p.a; p.x2 = p.side > 0 ? p.a : p.b; p.rx = clamp(p.x1 + p.side * p.run, 60, this.W - 60); const q = p.from !== 'g' && L.find((o) => o.id === p.from); p.ry = q ? q.y : -this.restAt(p.rx, 0.39) + 6; } return (this.platL = L);
  }
  plat(id) { return id === 'g' ? null : this.plats().find((p) => p.id === id) || null; }
  /** altura natural del lecho, sin contar lo excavado */
  restAt(x, z) { return this.ter.base + (this.def.prof ? this.def.prof(x / this.W, z) : 0); }

  // ---------- colocación ----------
  rebuild(first) {
    const home = this.home, deep = home.items.some((i) => i.id === 'deep' && i.on); if (deep !== this.deep) { this.deep = deep; this.ter.setBase(deep ? 172 : 124); } const seen = new Set();
    for (const it of [...home.items].sort((a, b) => (ITEM[a.id]?.mount === 'loose') - (ITEM[b.id]?.mount === 'loose'))) {
      const d = ITEM[it.id]; if (!d || !it.on) continue; seen.add(it.uid); if (it.x == null || !isFinite(it.x)) it.x = this.freeX(it) ?? this.W / 2; if (d.mount === 'loose') { if (!first && it.y == null) it.y = -this.H + 120; this.phys.add(it); } else if (d.mount === 'floor') { const f = d.face && it.x > this.W / 2 ? -1 : 1, u = this.phys.furn.get(it.uid); if (u && u.flip !== f) this.phys.remove(it.uid); this.phys.addFurn(it, f); } else if (d.mount === 'wall') this.phys.addFixed(it, this.wallY(it)); else if (shapeOf(it.id).hang) this.phys.addHang(it, this.hangLen(it)); if (d.mount === 'robot' && !this.robot) this.robot = { it, x: it.x, dir: 1, wait: 4, busy: 0 };
      // lo recién llegado o cambiado de sitio despierta su curiosidad
      if (d.mount === 'apply' || d.mount === 'robot') continue; const k = this.known[it.uid]; if (!first && (k === undefined || (d.mount !== 'loose' && Math.abs(k - it.x) > 70))) this.curio[it.uid] = Math.max(this.curio[it.uid] || 0, k === undefined ? 1 : 0.55); this.known[it.uid] = it.x;
    }
    if (this.robot && !seen.has(this.robot.it.uid)) this.robot = null; for (const uid of [...this.phys.bodies.keys(), ...this.phys.furn.keys()]) if (!seen.has(uid)) { this.food.drop(uid); this.phys.remove(uid); for (const a of this.actors) a.lost?.(uid); }
    this.phys.setPlats(this.plats().map((p) => ({ id: p.id, a: p.a, b: p.b, y: p.y }))); this.fxc = cageFx(home); const pal = home.items.find((i) => i.on && ITEM[i.id].slot === 'sub'); this.subId = pal?.id || 'sub_paper'; const s = (this.pal = ITEM[this.subId].sub); this.fx.pal = s.conf ? [...s.conf, s.a] : [s.a, s.b, s.c];
  }
  halfW(d) { return (d.id === 'shelf' ? SHELF.w : d.w) / 2; }
  /** ¿cabe el objeto en x? Se permiten solapes entre planos de profundidad distintos */
  fits(it, x, roomy = false) {
    const d = ITEM[it.id], hw = this.halfW(d), W = this.W; if (x - hw < 26 || x + hw > W - 26 || (roomy && d.cat === 'tunel' && (x - d.w / 2 < 150 || x + d.w / 2 > W - 150))) return false; const shelf = d.id === 'shelf';
    // nada tapado por una rampa ni por sus patas: se tiene que ver y poder usar
    if (d.mount === 'floor' || d.mount === 'wall' || d.uniq === 'bowl') for (const p of this.plats()) { if (p.it === it) continue; const top = d.mount === 'wall' ? -this.wallY(it) - this.ter.base + d.h / 2 : d.h, bot = d.mount === 'wall' ? top - d.h : 0, L = Math.min(p.rx, p.x1), R = Math.max(p.rx, p.x1), y0 = -(p.ry + this.ter.base), at = (q) => { const k = clamp((q - p.rx) / (p.x1 - p.rx)); return y0 + (p.h - y0) * k; }; const a = Math.max(L - (p.rx < p.x1 ? 40 : 0), x - hw * 0.86), b = Math.min(R + (p.rx > p.x1 ? 40 : 0), x + hw * 0.86); if (b > a) { const lo = Math.min(at(a), at(b)) - 66, hi = Math.max(at(a), at(b)) + 40; if (lo < top && hi > bot) return false; } if (d.mount === 'wall') for (const q of [p.a + 24, p.b - 24]) if (Math.abs(x - q) < hw + 14 && bot < p.h) return false; }
    for (const p of this.plats()) { if (p.it === it || x + hw < p.a - 6 || x - hw > p.b + 6) continue; if (shelf) return false; if (d.mount === 'floor' && d.h > p.h - 24) return false; if (d.mount === 'ceil') return false; if (d.mount === 'wall') { const y = -this.wallY(it) - this.ter.base; if (y + d.h / 2 > p.h - 26 && y - d.h / 2 < p.h + 20) return false; } }
    for (const o of this.home.items) { if (o === it || !o.on || o.x == null) continue; const e = ITEM[o.id]; if (['loose', 'robot', 'apply'].includes(e.mount) || e.id === 'shelf') continue; const gap = Math.abs(o.x - x), sum = hw + this.halfW(e); if (shelf) { if (gap < sum && ((e.mount === 'floor' && e.h > SHELF.y - 24) || e.mount === 'ceil')) return false; continue; } const same = d.mount === e.mount && Math.abs(d.z - e.z) < 0.14; if (roomy && d.mount !== e.mount && gap < sum * 0.86) { /* nada alto tapando una botella ni una bola de discoteca encima de la canasta */ const span = (q, i) => (q.mount === 'floor' ? [0, q.h] : q.mount === 'wall' ? [-this.wallY(i) - this.ter.base - q.h / 2, -this.wallY(i) - this.ter.base + q.h / 2] : [this.H - this.ter.base - this.ceilH(q), 1e4]), p = span(d, it), q = span(e, o); if (p[0] < q[1] + (d.mount === 'ceil' || e.mount === 'ceil' ? 170 : -24) && q[0] < p[1] + (d.mount === 'ceil' || e.mount === 'ceil' ? 170 : -24) && (d.hoop || e.hoop || d.mount === 'wall' || e.mount === 'wall')) return false; } if (d.mount === 'wall' && e.mount === 'wall') { if (gap < sum * 0.8 && Math.abs(this.wallY(o) - this.wallY(it)) < (d.h + e.h) * 0.42) return false; continue; } if (same && gap < sum * 0.9) return false; if (d.mount === 'floor' && e.mount === 'floor' && !same && gap < (roomy ? sum * 0.92 : Math.min(hw, this.halfW(e)) * (d.cat === 'refugio' || e.cat === 'refugio' ? 1.15 : 0.8) + 24)) return false; }
    return true;
  }
  freeX(it) { const d = ITEM[it.id], W = this.W; if (d.uniq === 'bowl') { for (let i = 0; i < 40; i++) { const x = rand(W * 0.24, W * 0.76); if (this.fits(it, x)) return Math.round(x); } return W * 0.6; } if (d.mount === 'loose') return rand(W * 0.28, W * 0.72); if (d.mount === 'robot') return W * 0.7; const hw = this.halfW(d), c = d.mount === 'ceil' && d.w > 500 ? [W / 2] : d.id === 'shelf' ? [W - 300, 330] : []; for (let k = 0; k < 120; k++) c.push(30 + hw + (((k * 37) % 120) / 119) * (W - 60 - hw * 2)); for (const roomy of d.mount === 'loose' ? [false] : [true, false]) for (const x of c) if (this.fits(it, x, roomy)) return Math.round(x); return null; }
  /** tras una mudanza: lo que haya quedado bajo una rampa o tapado por una pata se va al hueco libre más cercano */
  tidy() { for (const it of this.home.items) { const d = ITEM[it.id]; if (!it.on || it.x == null || !['floor', 'wall', 'ceil', 'loose'].includes(d.mount) || (d.mount === 'loose' && d.uniq !== 'bowl') || this.fits(it, it.x)) continue; let b = null; for (let k = 1; k < 80 && b === null; k++) for (const s of [1, -1]) { const x = it.x + s * k * 34; if (this.fits(it, x)) { b = x; break; } } if (b !== null) { it.x = Math.round(b); if (d.mount === 'loose') it.y = null; } } this.rebuild(true); }
  hasRoom(it) { return ITEM[it.id].mount === 'apply' || this.freeX({ ...it }) !== null; }
  /** los objetos de techo alargan la cuerda en pantallas altas */
  ceilH(d) { return d.low ? this.H - this.ter.base - d.low : d.w > 500 ? d.h : d.h + Math.max(0, this.H - 860); }
  /** distancia del techo al centro de lo que cuelga (según el dibujo) */
  hangLen(it) { const h = this.ceilH(ITEM[it.id]); return h - { punch: 46, swing: 12, chimes: 90 }[it.id]; }
  /** altura del centro de lo que cuelga del techo o de la pared */
  wallY(it) { const d = ITEM[it.id]; if (d.mount === 'ceil') { const u = this.phys.furn.get(it.uid); return u?.hang ? this.phys.pos(u)[1] : -this.H + this.ceilH(d) - Math.min(60, d.h * 0.3); } return -(d.cat === 'bebedero' ? this.restAt(it.x ?? this.W / 2, 0.95) + 212 : Math.min(this.H - d.h / 2 - 50, (it.y > 0 ? it.y : d.y) + (this.H > 1050 ? 60 : 0))); }
  setHeight(H) { if (Math.abs(H - this.H) < 2) return; this.H = H; this.phys.setHeight(H); for (const it of this.home.items) if (it.on && ITEM[it.id].mount === 'wall') this.phys.addFixed(it, this.wallY(it)); else if (it.on && shapeOf(it.id).hang) this.phys.addHang(it, this.hangLen(it)); }

  // ---------- superficies ----------
  ground(x, z = 0.3) { return -this.ter.at(x, z); }
  /** Donde pisa un hámster en (x, z): el lecho o lo que haya encima, con los bordes en rampa para que suba andando */
  surfaceY(x, z, on = null) {
    let y = this.ground(x, z); for (const [, u] of this.phys.furn) { const f = u.sh.surf; if (!f || u.fixed) continue; const kz = clamp((u.dz + 0.06 - Math.abs(z - u.z)) / 0.06); if (kz <= 0) continue; if (u.sh.single && !u.sh.tube && !u.sh.door && on !== u.it.uid) continue; const dx = x - u.x, d = Math.abs(dx) - f.hw, e = f.e || 20; if (d > e) continue; const k = d <= 0 ? 1 : 1 - d / e, s = u.y - (f.f ? f.f(dx) : f.h) + Math.tan(u.a) * dx; y = Math.min(y, y + (s - y) * k * k * (3 - 2 * k) * kz); } return y;
  }
  /** centro, altura y giro con que se dibuja un objeto en este fotograma */
  vis(it) { const u = this.phys.bodies.get(it.uid) || this.phys.furn.get(it.uid); return u ? this.phys.view(u, this.alpha) : [it.x, ITEM[it.id].mount === 'wall' ? this.wallY(it) : this.ground(it.x, ITEM[it.id].z), it.a || 0]; }
  itemTop(it) { const d = ITEM[it.id], v = this.vis(it); return d.mount === 'loose' ? v[1] - d.h / 2 : v[1] - d.h; }
  syncSpots(first) { const n = Math.min(14, Math.round(this.home.poop)); while (this.spots.length < n) { const a = this.actors[(Math.random() * this.actors.length) | 0]; this.spots.push({ x: first || !a || a.level !== 'g' ? rand(120, this.W - 120) : clamp(a.x - a.dir * 60 + rand(-40, 40), 80, this.W - 80), z: rand(0.12, 0.6), a: rand(-0.5, 0.5), t: 0, k: Math.floor(rand(0, 3)) }); } while (this.spots.length > n && !first) this.spots.pop(); }

  // ---------- acciones del jugador ----------
  each(f) { for (const a of this.actors) f(a); }
  feed(it = null) { const add = this.g.refillFood(it, (b, amount) => { if (!this.food.pouring(b)) { this.food.pour(b, amount); this.sound('pour'); this.each((a) => a.notice(b.x, 'food', b)); } }); return add; }
  water(it = null) { const q = this.g.need('bebedero').find((n) => !it || n[0] === it); if (!q) return 0; const from = q[0].fill || 0, add = this.g.refillWater(q[0]); this.pour = { kind: 'water', it: q[0], t: 0, from, to: q[0].fill, cap: q[2] }; if (add > 4) this.sound('water'); return add; }
  /** baja el nivel de comida y agua (tutorial repetido): los granos que sobran desaparecen de uno en uno */
  drain(food, water) { for (const it of this.fxc.bottles) it.fill = Math.min(it.fill, water); for (const it of this.fxc.bowls) { let n = it.fill; for (const g of [...this.phys.grains]) if (g.bowl === it.uid && n > food) { n -= g.v; this.phys.destroy(g); } it.fill = Math.min(it.fill, food); } }
  treat(id, x, y) { const s = this.home.snacks, a = this.actor; if (!s[id]) return false; if (--s[id] <= 0) delete s[id]; this.dropTreat(id, x ?? clamp(a.x + a.dir * 150, 90, this.W - 90), y ?? -this.H * 0.72); this.g.p.stats.snacks = (this.g.p.stats.snacks || 0) + 1; this.g.checkAch(); this.sound('pop'); return true; }
  dropTreat(id, x, y, vx = 0, vy = 0, z = 0.27) { this.treats.push({ id, u: this.phys.addTreat(id, x, y, z, vx, vy), t: 0 }); if (this.treats.length > 14) this.phys.destroy(this.treats.shift().u); this.each((a) => a.smell()); }
  treatPos(t) { return this.phys.view(t.u, this.alpha); }
  /** limpia alrededor de x: suciedad y comida derramada; devuelve lo recogido */
  sweep(x, z = 0.3) {
    const r = this.fxc.broom ? 170 : 95; let n = 0; for (let i = this.spots.length - 1; i >= 0; i--) if (Math.abs(this.spots[i].x - x) < r) { const s = this.spots[i]; this.spots.splice(i, 1); this.home.poop = Math.max(0, this.home.poop - 1); n++; this.fx.burst('spark', s.x, this.ground(s.x, s.z) - 10, 5, { z: s.z }); } const g = this.food.sweep(x, z, r * 0.8);
    this.each((a) => { a.n.clean = clamp(a.n.clean + n * 6 + (a.n.clean < 100 ? 0.9 : 0), 0, 100); if (n) this.g.trust(a.run, 0.25 * n); }); if (n) { this.g.p.stats.cleaned = (this.g.p.stats.cleaned || 0) + n; this.g.checkAch(); this.sound('pop'); } this.ter.smoothAt(x, z, 0.1, r); if (Math.random() < 0.5) this.fx.burst('dust', x, this.ground(x, z) - 6, 1, { z: 0.3 }); return n + (g ? 1 : 0);
  }
  squeeze(it) { const d = ITEM[it.id], s = this.state(it.uid), u = this.phys.bodies.get(it.uid); s.squeeze = 1; if (u) this.phys.push(u, rand(-0.5, 0.5), -1.6); if (d.squeak) { this.sound(d.squeak); this.g.p.stats.squeaks = (this.g.p.stats.squeaks || 0) + 1; this.g.checkAch(); this.each((a) => a.heard(it.x, d.squeak === 'chicken' ? 0.55 : 0.22, it)); } else if (d.sfx === 'bell') { this.sound('bell'); this.each((a) => a.heard(it.x, 0.15, it)); } else this.sound('tap'); }
  /** toque sobre un objeto: cada uno responde a su manera */
  touch(it) {
    const d = ITEM[it.id], s = this.state(it.uid); if (d.squeak || (d.mount === 'loose' && d.uniq !== 'bowl')) { this.squeeze(it); return 'toy'; } if (d.cat === 'comedero' || d.id === 'sack' || d.id === 'auto_feeder') return 'food'; if (d.cat === 'bebedero' || d.id === 'tank' || d.id === 'auto_water') return 'water';
    if (d.cat === 'rueda') { s.vs += 5; this.sound('clunk'); this.each((a) => a.heard(it.x, 0.1, it)); } else if (d.id === 'music') { s.on = 6; this.sound('lullaby'); this.fx.burst('notes', it.x, this.ground(it.x, d.z) - 160, 5, { z: d.z }); this.each((a) => { a.n.calm = clamp(a.n.calm + 1.2, 0, 100); }); } else if (d.id === 'seesaw') { s.vs += s.angle > 0 ? -5 : 5; this.sound('clunk'); } else if (d.id === 'button') this.press(it); else if (d.id === 'disco') this.party(it); else if (d.id === 'fan') { s.on = s.on > 0.5 ? 0.3 : 9; this.sound('tap'); if (s.on > 1) { this.sound('fan'); this.each((a) => a.heard(it.x, 0.12, it)); } } else if (d.id === 'drum') { s.squeeze = 1; this.sound('drum'); this.fx.burst('notes', it.x, this.itemTop(it) - 20, 2, { z: d.z }); this.each((a) => a.heard(it.x, 0.2, it)); } else if (d.id === 'tv') { s.on = s.on > 1 ? 0.2 : 40; this.sound('tap'); if (s.on > 1) this.each((a) => a.heard(it.x, 0.1, it)); } else if (d.id === 'launcher') this.launch(it, true); else if (d.id === 'tramp') { s.dv = 9; this.sound('boing'); } else if (d.id === 'lever') { s.press = 1; this.sound('clunk'); this.each((a) => a.heard(it.x, 0.12, it)); } else if (d.id === 'track') { s.on = 1; this.sound('bell'); } else if (shapeOf(d.id).hang) { const u = this.phys.furn.get(it.uid); if (u) this.phys.push(u, (Math.random() < 0.5 ? -1 : 1) * 2.4, 0); this.sound(d.id === 'chimes' ? 'chimes' : 'rustle'); } else if (d.mount === 'ceil') { s.vs += 1.4; this.sound('rustle'); } else if (d.id === 'clock') { this.sound('chirp'); s.on = 1.4; } else if (d.id === 'gnome') { s.look = -(s.look || 1); this.sound('tap'); } else if (d.cat === 'refugio') { s.wob = 1; this.sound('clunk'); this.each((a) => a.knock(it)); } else if (['mushrooms', 'crystals', 'moonlamp'].includes(d.id)) { s.on = 3; this.sound('magic'); } else { s.wob = 1; this.sound('rustle'); } return 'fx';
  }
  /** el botón rojo: cada vez pasa otra cosa */
  press(it) {
    const s = this.state(it.uid), P = this.phys, x = it.x, y = this.itemTop(it); s.press = 1; s.on = 1.6; this.sound('clunk'); let k; do k = (Math.random() * 7) | 0; while (k === s.last); s.last = k;
    if (k === 0) { for (let i = 0; i < 3; i++) this.fx.burst('conf', x + rand(-90, 90), y - rand(60, 220), 16, { z: 0.3 }); this.sound('jingle'); this.each((a) => a.cheer(x)); } else if (k === 1) { for (const [, u] of P.bodies) if (u.sh.round || ITEM[u.it.id].cat === 'peluche') P.push(u, rand(-1.6, 1.6), -rand(5, 8)); this.sound('boing'); }
    else if (k === 2) { this.sound('toot'); this.fx.burst('puff', x, y, 12, { z: 0.3 }); this.each((a) => a.heard(x, 0.5, it)); } else if (k === 3) { for (const i of this.home.items) if (i.on) { const q = this.state(i.uid); q.wob = 1; if (ITEM[i.id].cat === 'rueda') q.vs += rand(-7, 7); } this.sound('roll'); }
    else if (k === 4 && this.now - (this.home.btn || 0) > HOUR) { this.home.btn = this.now; this.dropTreat('s_seed', x, y - 40, rand(-140, 140), -520); this.sound('pop'); } else if (k === 5) { for (const i of this.home.items) if (i.on && ['disco', 'mushrooms', 'crystals', 'moonlamp', 'music'].includes(i.id)) this.state(i.uid).on = 6; this.fx.burst('stars', x, y - 60, 12, { z: 0.3 }); this.sound('magic'); this.each((a) => a.party?.()); } else { this.sound('squeak'); this.fx.burst('spark', x, y - 20, 8, { z: 0.3 }); }
  }
  party(it) { const s = this.state(it.uid); s.on = 12; this.sound('jingle'); this.each((a) => a.party(it)); }
  /** la pala golpea la pelota parada más cercana de su lado; las reglas son las mismas que para cualquier empujón */
  launch(it, user) {
    const s = this.state(it.uid), u0 = this.phys.furn.get(it.uid); if (!u0 || s.kick > 0.1) return false; const f = u0.flip, B = [...this.phys.bodies.values()].filter((u) => { const p = u.b.getPosition(), dx = (p.x * PX - u0.x) * f; return u.sh.round && !u.held && dx > 10 && dx < 190 && Math.abs(p.y * PX - (u0.y - u.r)) < 90; }).sort((a, b) => Math.abs(a.b.getPosition().x * PX - u0.x) - Math.abs(b.b.getPosition().x * PX - u0.x))[0]; if (!B && !user) return false; s.kick = 1; s.on = 1; this.sound('boing'); if (B) { this.phys.setZ(B, B.z + (it.z ?? ITEM[it.id].z - B.z) * 0.5); this.phys.push(B, f * rand(5, 8.5), -rand(6, 9.5)); this.each((a) => a.heard(it.x, 0.14, B.it)); } return true;
  }
  /** la palanca suelta una pipa como mucho seis veces al día */
  pull(it) { const s = this.state(it.uid), day = Math.floor(this.now / DAY); if (it.pd !== day) { it.pd = day; it.pn = 0; } s.press = 1; this.sound('clunk'); if ((it.pn || 0) >= 6) return false; it.pn = (it.pn || 0) + 1; this.dropTreat('s_seed', it.x - 20, this.itemTop(it) + 110, rand(-30, 30), 0, ITEM[it.id].z - 0.16); this.sound('pop'); return true; }
  /** resultado de un tiro que ha entrado: solo paga si se lanzó desde lejos */
  scored(shot, ring) { const pay = shot.far && this.g.basket(shot.id); this.fx.burst(pay ? 'spark' : 'dust', ring.x, ring.y + 30, pay ? 12 : 3, { z: ring.z }); if (pay) { this.sound('coin'); this.io.haptic?.(20); this.each((a) => a.cheer?.(ring.x)); } emit('basket', { pay: !!pay, far: shot.far, x: ring.x, y: ring.y }); }

  // ---------- bucle ----------
  update(dt, env) {
    this.t += dt; this.env = env; const { tilt } = this.io, jerk = tilt.update(dt), P = this.phys; this.gx = tilt.gx; this.gy = tilt.gy; P.setGravity(this.gx, this.gy); if (Math.abs(jerk[0]) + Math.abs(jerk[1]) > 0.04) P.shake(jerk[0] * 7, jerk[1] * 7); if (tilt.shake > 0.45 && this.t - this.lastShakeT > 0.14) { this.lastShakeT = this.t; const k = tilt.shake; P.shake(rand(-3, 3) * k, rand(-4.6, -0.5) * k); }
    this.acc += Math.min(dt, 0.1); let n = 0; while (this.acc >= STEP && n < 6) { this.acc -= STEP; n++; this.fixed(STEP); } if (n === 6) this.acc = 0; this.alpha = P.alpha = clamp(this.acc / STEP); if (n) P.sync(); for (const a of this.actors) a.visual(dt, this.alpha, env); this.impacts(); this.updateRobot(dt); this.fx.update(dt, this.gx, this.gy);
    for (let i = this.treats.length - 1; i >= 0; i--) { const t = this.treats[i]; if ((t.t += dt) > 600) { P.destroy(t.u); this.treats.splice(i, 1); } } if (this.pour && (this.pour.t += dt) > 1.5) this.pour = null; for (const k in this.curio) if (this.curio[k] > 0) this.curio[k] = Math.max(0, this.curio[k] - dt / 420); this.slow += dt; if (this.slow >= 1) { this.slow = 0; this.tick(); }
  }
  fixed(h) {
    this.k2 = !this.k2; if (this.k2) { const m = this.ter.relax(h * 2, this.gx, this.gy, this.io.tilt.shake); if (m > 14 && Math.random() < 0.2) { const x = rand(60, this.W - 60), z = rand(0, 0.8); this.fx.burst('dig', x, this.ground(x, z), 2, { dir: Math.sign(this.gx), z }); if (Math.random() < 0.3) this.sound('rustle', { k: 1 }); } }
    for (const a of this.actors) a.fixed(h); this.phys.step(); for (const a of this.actors) a.after(h); this.food.step(h); this.hoops.step(h); this.updateItems(h);
  }
  impacts() {
    for (const q of this.phys.hits) { const it = q.a?.it || q.b?.it, k = clamp(q.n / 5); if (q.grain) { if (this.t - (this.lastGrain || 0) > 0.05) { this.lastGrain = this.t; this.sound('grain'); } continue; } if ((q.n > 1 || q.land) && this.t - (this.lastHit || 0) > 0.07) { this.lastHit = this.t; this.sound(it && ITEM[it.id].sfx === 'bell' ? 'bell' : 'hit', { k: Math.max(k, q.land ? 0.4 : 0) }); if (q.land || q.n > 1.8) this.fx.burst('dust', q.x, q.land ? q.y : q.y + 20, q.land ? 5 : 2, { z: q.a?.z ?? 0.2 }); } for (const w of [q.a?.it, q.b?.it]) if (w) { const s = this.state(w.uid); s.squeeze = Math.max(s.squeeze, k * 0.6); if (q.n > 0.5 && this.t - (s.ht || -9) > 0.12) { const n = ITEM[w.id].sfx; if (n === 'drum') { s.ht = this.t; s.squeeze = 1; this.sound('drum', { k }); } else if (w.id === 'tramp') { s.ht = this.t; s.dv = 6 + k * 8; this.sound('boing', { v: 0.4 }); } else if (w.id === 'chimes') { s.ht = this.t; this.sound('chimes'); } } } } this.phys.hits.length = 0;
  }
  updateItems(dt) {
    const tiltA = Math.atan2(this.gx, Math.max(0.05, this.gy)), level = Math.abs(tiltA) < 0.3; for (const it of this.home.items) {
      if (!it.on) continue; const d = ITEM[it.id], s = this.state(it.uid); s.t += dt; if (s.brush > 0) s.brush = Math.max(0, s.brush - dt * 1.4); s.squeeze = Math.max(0, s.squeeze - dt * 3.2); if (s.on > 0) s.on = Math.max(0, s.on - dt); if (s.wob > 0) s.wob = Math.max(0, s.wob - dt * 2);
      // un cuenco o un monopatín volcado se endereza solo al rato, para que nunca quede inservible
      if ((d.uniq === 'bowl' || d.id === 'skate') && level) { const u = this.phys.bodies.get(it.uid); if (u && !u.held) { const g = Math.atan2(Math.sin(u.b.getAngle()), Math.cos(u.b.getAngle())); if (Math.abs(g) < 0.3) s.rt = 0; else if (this.phys.speed(u) < 150 && (s.rt = (s.rt || 0) + dt) > 5) { if (s.rt > 8) s.rt = 2; u.b.setAwake(true); u.b.setAngularVelocity(-g * 3.2); if (Math.abs(g) > 0.6 && u.b.getLinearVelocity().y > -0.3) u.b.applyLinearImpulse(new Vec2(0, -0.5 * u.b.getMass()), u.b.getWorldCenter(), true); } } }
      if (d.cat === 'rueda') { if (!s.rider) s.vs = approach(s.vs + this.gx * dt * 3, 0, 0.7, dt); s.spin += s.vs * dt; s.speed = clamp(Math.abs(s.vs) / 7); if (Math.abs(s.vs) > 0.6) { s.clk = (s.clk || 0) + Math.abs(s.vs) * dt; if (s.clk > 1.05) { s.clk = 0; if (d.fx.tune) { this.sound('note', { k: (s.nt = ((s.nt || 0) + 1) % 16) }); if (s.nt % 4 === 0) this.fx.burst('notes', it.x + rand(-120, 120), this.itemTop(it) - 90, 1, { z: d.z }); } else this.sound('wheel', { k: d.fx.noise || 0, v: 0.05 }); } } }
      else if (d.hang || shapeOf(d.id).hang) { const u = this.phys.furn.get(it.uid); if (u) { if (s.vs) { this.phys.push(u, s.vs, 0); s.vs = 0; } s.swing = u.b.getAngle(); s.on = approach(s.on, clamp(Math.abs(u.b.getAngularVelocity()) * 2), 4, dt); if (d.id === 'chimes' && s.on > 0.35 && this.t - (s.ht || -9) > 0.55) { s.ht = this.t; this.sound('chimes'); for (const a of this.actors) a.n.calm = clamp(a.n.calm + 0.12, 0, 100); } } }
      else if (d.id === 'fan') { const go = s.on > 0 ? 17 : 0; s.vs = approach(s.vs, go, 1.4, dt); s.spin += s.vs * dt; if (s.vs > 3) { const u0 = this.phys.furn.get(it.uid), f = u0?.flip || 1, k = s.vs / 17; for (const [, u] of this.phys.bodies) { const p = u.b.getPosition(), dx = (p.x * PX - it.x) * f, dy = p.y * PX - (u0?.y ?? 0); if (dx > 20 && dx < 760 && dy > -260 && dy < 20) this.phys.wind(u, f * k * 10 * (1 - dx / 800) * (u.sh.round ? 1 : 0.5)); } for (const a of this.actors) { const dx = (a.x - it.x) * f; if (a.level === 'g' && dx > 30 && dx < 520 && Math.abs(a.z - d.z) < 0.4) a.blown(f, k * (1 - dx / 560)); } if (Math.random() < dt * 9) this.fx.burst('dust', it.x + f * rand(60, 300), this.ground(it.x, d.z) - rand(20, 200), 1, { z: d.z, dir: f }); } }
      else if (d.id === 'tramp') { s.dv = (s.dv || 0) + (-(s.dip || 0) * 420 - (s.dv || 0) * 9) * dt; s.dip = clamp((s.dip || 0) + s.dv * dt, -0.6, 1); }
      else if (d.id === 'button' || d.id === 'lever') s.press = Math.max(0, (s.press || 0) - dt * 2.2);
      else if (d.id === 'launcher') { s.kick = Math.max(0, (s.kick || 0) - dt * 2.6); s.wt = (s.wt || 0) + dt; if (s.wt > 3) { s.wt = 0; const u0 = this.phys.furn.get(it.uid); let near = 0; for (const [, u] of this.phys.bodies) { const p = u.b.getPosition(), dx = (p.x * PX - it.x) * (u0?.flip || 1); if (u.sh.round && !u.held && dx > 10 && dx < 190 && this.phys.speed(u) < 30) near = 1; } s.idle = near ? (s.idle || 0) + 3 : 0; if (s.idle >= 9) { s.idle = 0; if (level && this.actors.some((a) => !a.asleep)) this.launch(it); } } }
      else if (d.id === 'track') { const u0 = this.phys.furn.get(it.uid); for (const [, u] of this.phys.bodies) { const p = u.b.getPosition(), dx = p.x * PX - it.x, dy = p.y * PX - (u0?.y ?? 0); const in_ = Math.abs(u.z - d.z) < 0.1 && dx > -215 && dx < 215 && dy < -14 && dy > -440; if (u.trk === it.uid && !in_) { u.trk = null; if (dx > 150 && dy > -130) { s.on = 1.4; this.sound('bell'); this.fx.burst('spark', it.x + 220, (u0?.y ?? 0) - 60, 8, { z: d.z - 0.05 }); this.each((a) => a.cheer(it.x)); this.g.p.stats.track = (this.g.p.stats.track || 0) + 1; u.vz = -0.5; } } else if (in_ && dy > -110 && dx > 60) u.trk = it.uid; } }
      else if (d.mount === 'ceil') { s.vs += (-(s.swing + tiltA) * 9 - s.vs * 1.3) * dt; s.swing = clamp(s.swing + s.vs * dt, -1.2, 1.2); }
      else if (d.id === 'seesaw') { let w = 0; for (const a of this.actors) if (a.onSaw === it.uid) w += clamp((a.x - it.x) / 120, -1, 1); const tgt = w ? clamp(w, -1, 1) * 0.17 : Math.sign(s.angle || 1) * 0.16 + this.gx * 0.2; s.vs += ((tgt - s.angle) * 60 - s.vs * 6) * dt; s.angle = clamp(s.angle + s.vs * dt, -0.18, 0.18); }
      else if (d.id === 'treatball') { const u = this.phys.bodies.get(it.uid); if (u) { s.roll = (s.roll || 0) + Math.abs(u.b.getAngularVelocity()) * dt; if (s.roll > 26 && this.t - (s.last || -99) > 40) { s.roll = 0; s.last = this.t; this.dropTreat('s_seed', it.x, it.y - 50, rand(-60, 60), -160, u.z); this.sound('pop'); } } }
    }
  }
  updateRobot(dt) { const r = this.robot; if (!r) return; r.busy = Math.max(0, r.busy - dt); if (r.wait > 0) { r.wait -= dt; return; } const t = this.spots[0]?.x ?? r.goal ?? (r.goal = rand(120, this.W - 120)), d = t - r.x; r.dir = Math.sign(d) || 1; r.x += r.dir * Math.min(Math.abs(d), 70 * dt); r.it.x = r.x; if (Math.abs(d) < 14) { if (this.spots[0]) { this.sweep(r.x); r.busy = 2; } r.goal = null; r.wait = r.busy ? 2 : rand(6, 30); } }

  /** paso de un segundo: necesidades, cumple-días y riesgo de cada habitante */
  tick() {
    const g = this.g, H = this.home; if (g.home !== H) return; let dt = this.now - H.lastSim; if (dt <= 0) return; if (dt > 90e3) { emit('gap', dt); return; } for (const h of H.hams) { const nx = h.born + (h.day + 1) * DAY; if (nx > H.lastSim && nx < H.lastSim + dt) dt = Math.max(1, nx - H.lastSim); } H.lastSim += dt; const at = new Date(H.lastSim), hour = hourOf(at); this.fxc = cageFx(H);
    if (this.fxc.clean) H.poop = Math.max(0, H.poop - dt / (2 * HOUR)); H.poop = Math.min(16, H.poop + (dt / (7 * HOUR)) * H.hams.length); if (!this.robot || Math.round(H.poop) > this.spots.length) this.syncSpots(); autoCare(H, { ...this.fxc, bowls: this.fxc.bowls.filter((b) => !this.food.pouring(b)) }, (b, n) => this.food.pour(b, n));
    for (const a of [...this.actors]) {
      const h = a.run; if (a.dying) continue; const act = a.simAct(); stepNeeds(h, dt, act, cageFx(H, h), hour); if (act === 'sleep') h.st.sleepMs = (h.st.sleepMs || 0) + dt; accumulate(h, dt); const rate = stepStrain(h, dt); h.lastSim = H.lastSim; if (H.lastSim >= h.born + (h.day + 1) * DAY) { h.day++; g.onDay(h, H.lastSim); } a.reactNeeds();
      const ex = a.danger || 0, ctx = g.worldCtx(h, at, { asleep: act === 'sleep', act: a.riskAct?.() || a.act, near: a.nearId?.(), shake: ex > 0 && a.dangerKind === 'shake', noise: ex > 0 && a.dangerKind === 'noise' });
      if (h.debut && H.lastSim - h.born >= h.debut && a.mode === 'auto') { h.debut = null; if (Math.random() < CFG.debut.fatal && !g.p.flags.immortal) { this.end(a, g.pickFinal(ctx)); continue; } a.tryHappening(true); }
      const fin = g.risk(g.hazard(h, rate, { act: ctx.act, live: true }), dt / DAY, ctx, ex * 86400); if (fin) this.end(a, fin);
    }
    if ((this.ticks = (this.ticks || 0) + 1) % 10 === 0) { this.store(); g.save(); }
  }
  store() { this.home.sub = this.ter.save(); this.home.crumbs = this.food.save(); for (const a of this.actors) { a.run.px = Math.round(a.x); a.run.pz = Math.round(a.z * 1000) / 1000; } }
  /** se despide un hámster; los demás siguen con su vida */
  end(a, final) { if (a.dying || !final) return; a.dying = true; this.unclaim(a); this.store(); emit('ending', { ham: a.run, final, at: this.now }); }
}
export { capOf, PX };
