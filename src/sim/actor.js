// El hámster: decide qué hacer (IA por utilidad con rasgos, memoria y costumbre), se mueve con su propio cuerpo físico y reacciona.
// fixed(h) es la simulación a paso fijo; visual(dt) es la animación, interpolada. Las conductas viven en plans.js y las rutas en nav.js.
import { TAU, clamp, lerp, rand, pick, approach, weighted } from '../core/math.js';
import { ITEM } from '../data/items.js';
import { CFG } from '../data/config.js';
import { shapeOf } from '../data/shapes.js';
import { PX } from '../physics/world.js';
import { SKIN } from '../data/skins.js';
import { HAPPENINGS } from '../data/happenings.js';
import { STRIDE } from '../art/poses.js';
import { POSE0 } from '../art/rig.js';
import { check } from './conditions.js';
import { activity, hourOf } from './daynight.js';
import { emit } from '../core/bus.js';
import { Plans } from './plans.js';
import { Plans2, WEIGHT2 } from './plans2.js';
import { Mixer, Life, GAITS } from './motion.js';
import { ZW, ZMIN, ZMAX, route, unstick, obstacles, inCore, footprint, climbPath } from './nav.js';
const MIN = 60e3, BODY = 44, FRONTAL = new Set(['sitFront', 'beg', 'wave', 'celebrate', 'dance', 'groomBelly', 'sleepBack', 'hug']);
const wrap = (a) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };

export class Actor {
  constructor(cage, run) {
    this.c = cage; this.run = run; this.uid = run.uid; this.W = cage.W; this.T = run.traits; this.sk = SKIN[run.skin]; this.k = 1.3 * this.sk.size * (run.sizeVar || 1); this.tempo = 0.84 + this.T.energy * 0.36;
    this.x = clamp(run.px ?? rand(this.W * 0.3, this.W * 0.7), 84, this.W - 84); this.z = clamp(run.pz ?? rand(0.2, 0.5), ZMIN, ZMAX); this.y = 0; this.dir = 1; this.th = 0; this.level = 'g'; this.mode = 'auto'; this.mix = new Mixer('sit'); this.life = new Life(this.T); this.pose = { ...POSE0 }; this.pn = 'sit'; this.want = 'sit'; this.ph = 0; this.t = 0; this.v = 0; this.plan = []; this.act = 'rest'; this.inside = null; this.on = null; this.bubble = null; this.hold = null; this.hop = 0; this.spin = 0; this.pitch = 0; this.happyT = 0; this.petT = 0; this.danger = 0; this.nextEv = rand(50, 150); this.stepT = 0; this.scare = 0; this.pause = 0; this.puff = 0; this.attn = 0; this.adv = 0; this.mvx = this.mvz = 0; this.blockT = 0; this.phi = 0; this.bites = []; this.heading();
    this.freeSpot(); this.y = cage.surfaceY(this.x, this.z); this.body = cage.phys.addHam(this); this.keep(); if (run.macro?.asleep) this.sleepPlan(true); else this.do(pick(['look', 'sniffLow', 'groomNose']), rand(1.2, 3)); this.teleport(); this.mix = new Mixer(this.plan[0]?.pose || 'sit'); this.pn = this.want = this.mix.name; this.keep(); this.visual(0, 1);
  }
  leave() { this.release(); this.c.phys.removeHam(this.body); }
  /** guarda el estado anterior para interpolar el dibujo */
  keep() { this.ox = this.x; this.oy = this.y; this.oz = this.z; this.oth = this.th; this.osp = this.spin; this.op = this.pitch; }
  teleport() { this.body.b.setTransform({ x: this.x / PX, y: (this.y - BODY * this.k) / PX }, this.mode === 'tumble' ? this.spin : 0); this.body.b.setLinearVelocity({ x: 0, y: 0 }); this.keep(); }
  get n() { return this.run.needs; }
  get asleep() { return this.act === 'sleep'; }
  simAct() { return ['sleep', 'wheel', 'eat', 'drink', 'dig', 'play', 'groom', 'walk'].includes(this.act) ? this.act : 'rest'; }
  say(id, secs = 2.4) { this.bubble = { id, t: 0, life: secs }; }
  snd(id, o) { this.c.sound(id, o); }
  mouth() { const p = this.pose; return [this.x + this.face * (p.hdx + 24) * this.k, this.y + (p.hdy + 14 + p.lift) * this.k]; }
  /** orientación continua: th=0 mira a la derecha, π/2 hacia ti, π a la izquierda, -π/2 al fondo */
  heading() { const c = Math.cos(this.th); this.face = c >= 0 ? Math.max(c, 0.001) : c; this.turn = Math.abs(c); this.toward = Math.sin(this.th) >= -0.02 ? 1 : -1; }
  freeSpot() { if (this.level !== 'g') return; const q = unstick(this.c, this.x, this.z, this.k); if (q) [this.x, this.z] = q; }

  // ---------- construcción de planes ----------
  clear() { const s = this.plan[0]; if (s?.on) s.end?.(); this.plan = []; this.pause = 0; this.release(); }
  release() { this.leaveWheel(); this.inside = null; this.hold = null; this.ghost = 0; this.airY = null; this.hard = false; this.airSpin = 0; this.hang = null; this.seated = false; this.on = null; this.onSaw = null; this.ride = null; this.goal = null; this.body.use = null; this.c.unclaim(this.uid); this.phs = null; }
  /** se propone usar un objeto: pide turno y recuerda dónde estaba, por si alguien lo mueve */
  aim(it) { if (!this.c.claim(it, this.uid)) return false; this.goal = { uid: it.uid, x: it.x }; return true; }
  leaveWheel() { if (this.drive) { const s = this.c.state(this.drive); if (s.rider === this.uid) s.rider = null; this.drive = null; } }
  /** han quitado un objeto de la jaula: si dependía de él, se cae o cambia de idea */
  lost(uid) { if (this.goal?.uid !== uid && this.inside !== uid && this.on !== uid && !this.plan.some((s) => s.tgt === uid)) return; const air = this.c.ground(this.x, this.z) - this.y > 40; if (this.asleep) this.run.macro = { asleep: false, until: this.c.now + 8 * MIN }; this.clear(); this.goalName = ''; this.act = 'rest'; if (air) this.fallStart(0, 0); this.do('freeze', 0.6, { start: () => this.say('!', 1) }).do('look', 1.4); }
  do(pose, secs, o = {}) { this.plan.push({ k: 'do', pose, secs: secs > 0 ? secs : 1, ...o }); return this; }
  call(f) { this.plan.push({ k: 'call', f }); return this; }
  go(x, o = {}) {
    const lv = o.level || 'g', from = this.lvEnd(); if (lv !== from) for (const { p, up } of climbPath(this.c, from, lv)) { const base = up ? p.from : p.id, s = Math.sign(p.x1 - p.rx); this.plan.push({ k: 'go', x: up ? p.rx - s * 34 : p.x1 - s * 10, z: 0.39, run: o.run, lvl: base, soft: true }); this.plan.push({ k: 'ramp', up, id: p.id, from: p.from }); }
    this.plan.push({ k: 'go', x: clamp(x, 84, this.W - 84), z: 0.3, ...o, lvl: lv }); return this;
  }
  /** tramo recto sin rodeos: dentro de túneles, sobre el balancín o la rampa */
  line(x, o = {}) { this.plan.push({ k: 'go', x, z: null, direct: true, lvl: 'g', steady: true, ...o }); return this; }
  lvEnd() { for (let i = this.plan.length - 1; i >= 0; i--) if (this.plan[i].k === 'ramp') return this.plan[i].up ? this.plan[i].id : this.plan[i].from; return this.level === 'r' ? this.rampId || 'g' : this.level; }
  face2(x) { return this.call(() => { this.dir = x > this.x ? 1 : -1; }); }

  // ---------- memoria y costumbre ----------
  remember(id) { const m = this.run.mem; m.push(id); if (m.length > 10) m.shift(); }
  recent(id) { let s = 0; this.run.mem.forEach((m, i, a) => { if (m === id) s += 0.5 + 0.5 * (i / a.length); }); return s; }
  use(it, amt = 6) { const f = this.run.fam; f[it.uid] = clamp((f[it.uid] || 0) + amt * (0.5 + this.T.habit), 0, 100); }
  novelty(it) { return 1 - ((this.run.fam[it.uid] || 0) / 100) * 0.6; }

  // ---------- decisión ----------
  think() {
    const c = this.c, run = this.run, n = this.n, T = this.T, now = c.now, h = hourOf(new Date(now)), act = activity(h, T.chrono), R = Math.random; const M = (run.macro ||= { asleep: false, until: now + 20 * MIN });
    if (now >= M.until) { const p = clamp(1.12 - act * 1.05 + (50 - n.energy) / 90 + (0.5 - T.energy) * 0.25, 0.04, 0.97); M.asleep = R() < p; M.until = now + (M.asleep ? 30 + R() * 80 : 12 + R() * 45 * (0.5 + act)) * MIN; }
    const F = c.fxc, foodAny = F.bowls.some((b) => b.fill > 0.5), waterAny = F.bottles.some((b) => b.fill > 0.5); if (M.asleep && !(n.food < 22 && foodAny) && !(n.water < 22 && waterAny)) return this.sleepPlan();
    const O = []; const add = (id, s, f) => { if (s > 0) O.push([id, s * (1 - 0.32 * this.recent(id)) * rand(0.75, 1.25), f]); }; const lively = 0.35 + act * 0.5 + T.energy * 0.35 + n.energy / 300;
    const best = (L) => L.filter((i) => c.canUse(i, this.uid)).sort((a, b) => (b.fill > 0.5) - (a.fill > 0.5) || Math.abs(a.x - this.x) - Math.abs(b.x - this.x))[0], bowl = best(F.bowls), bottle = best(F.bottles); const hungry = clamp((84 - n.food) / 60), thirsty = clamp((86 - n.water) / 60);
    if (bowl) add('eat', bowl.fill > 0.5 ? hungry * hungry * 5 + hungry * (0.4 + T.greedy * 0.8) : n.food < 42 ? 1.6 : 0, () => this.eatPlan(bowl)); if (bottle) add('drink', bottle.fill > 0.5 ? thirsty * thirsty * 5 + thirsty * 0.5 : n.water < 42 ? 1.5 : 0, () => this.drinkPlan(bottle));
    const sp = hungry > 0.05 && c.food.spill(this.x, this.z); if (sp) add('crumb', 0.5 + hungry * hungry * 5 + T.greedy * 0.8 + T.curiosity * 0.4, () => this.crumbPlan());
    for (const o of c.actors) if (o !== this && o.mode === 'auto' && o.level === this.level && !o.drive) { const like = this.bond(o); if (o.asleep) { if (n.energy < 45) add('pal:' + o.uid, 0.4 * T.social, () => this.huddlePlan(o)); } else add('pal:' + o.uid, (0.3 + T.social * 1.1 + T.play * 0.4) * lively * (0.5 + like), () => this.palPlan(o)); }
    if (c.treats.length) add('treat', 3 + T.greedy * 2, () => this.treatPlan());
    for (const it of c.home.items) { const q = it.on && c.curio[it.uid]; if (q > 0.05) add('new:' + it.uid, q * (1.1 + T.curiosity * 2.2 + T.brave * 0.6), () => this.investigatePlan(it)); }
    for (const it of c.on('rueda')) add('wheel', (0.16 + T.run * 1.05) * lively * clamp(n.energy / 45) * this.novelty(it) * clamp(n.food / 25), () => this.wheelPlan(it));
    add('dig', (0.15 + T.dig * 1.5) * lively * (c.fxc.dig ? 1.25 : 1), () => this.digPlan()); add('groom', 0.45 + (100 - n.clean) / 160, () => this.groomPlan()); add('explore', (0.35 + T.explore * 0.9 + T.curiosity * 0.4) * lively, () => this.explorePlan());
    add('idle', 0.55 + (1 - T.energy) * 0.8 + (1 - act) * 0.5, () => this.idlePlan()); add('glass', (n.trust / 100) * (0.4 + T.social) * 0.9 + (n.food < 30 || n.water < 30 ? 1.4 : 0) * (0.4 + T.trusting), () => this.glassPlan()); add('hide', T.hide * (1 - T.brave) * 0.9 + (100 - n.calm) / 90 * T.hide, () => this.hidePlan(rand(5, 16)));
    const W2 = WEIGHT2(T, n, lively); for (const it of c.home.items) {
      if (!it.on || !c.canUse(it, this.uid)) continue; const d = ITEM[it.id], nv = this.novelty(it), p = (0.25 + T.play) * nv; const V = d.ai; if (d.mount === 'loose' && d.uniq !== 'bowl') { add('play:' + it.uid, p * 0.85 * lively * (d.fx.fun || 1), () => this.playPlan(it)); if (V.includes('hug')) add('hug:' + it.uid, (0.15 + T.social * 0.5 + (100 - n.calm) / 160) * nv, () => this.hugPlan(it)); continue; }
      for (const v of V) { const f = this[v + 'Plan']; const w = { tunnel: (0.3 + T.explore * 0.7 + T.play * 0.3) * lively, smell: 0.2 + T.curiosity * 0.4, perch: 0.2 + T.brave * 0.5, bathe: 0.15 + clamp((86 - n.clean) / 40) * 2, chew: 0.3 + T.patience * 0.3, forage: 0.4 + T.greedy * 0.5 + T.curiosity * 0.3, nibble: 0.25 + T.greedy * 0.6 * hungry + T.brave * 0.2, puzzle: 0.3 + T.curiosity * 0.6 + T.patience * 0.3, seesaw: 0.25 + T.silly * 0.7, nap: n.energy < 70 ? 0.25 + (1 - T.energy) * 0.6 : 0, mirror: 0.2 + T.social * 0.5, listen: 0.15 + (100 - n.calm) / 130, climb: 0 }[v] ?? W2[v]; if (f && w) add(v, w * nv, () => f.call(this, it)); }
    }
    if (c.plats().length) add('climb', 0.35 + T.explore * 0.6 + T.brave * 0.3 + T.curiosity * 0.2, () => this.climbPlan()); if (T.silly > 0.25) add('gag', 0.12 + T.silly * 0.3, () => this.gagPlan());
    // no siempre elige lo óptimo: hay margen para el capricho
    const top = O.sort((a, b) => b[1] - a[1]).slice(0, 7); const ch = weighted(top, (o) => o[1] * o[1]); if (!ch) return this.idlePlan(); this.remember(ch[0]); this.goalName = ch[0]; ch[2]();
  }

  wake(annoyed, why) { if (!this.asleep) return; this.clear(); this.run.macro = { asleep: false, until: this.c.now + rand(annoyed ? 2 : 8, annoyed ? 6 : 24) * MIN }; this.act = 'rest'; if (annoyed) { this.do('freeze', 0.8, { start: () => this.say('!', 1) }).do('sulk', 2, { start: () => this.say('mmm', 1.8) }); this.n.calm = clamp(this.n.calm - 3, 0, 100); } else { this.do('look', rand(0.8, 1.8)).do('yawn', 1.1, { start: () => this.snd('yawn') }).do('stretch', 1.4); if (Math.random() < 0.6) this.do('scratch', rand(0.7, 1.4), { act: 'groom' }); this.do('groomNose', 1, { act: 'groom' }).do('groom', rand(1, 2.4), { act: 'groom' }).do('sniffLow', 1); } this.woke = why; }

  // ---------- reacciones ----------
  smell() { if (this.mode !== 'auto') return; if (this.asleep) { if (!this.smelling) this.smelling = rand(3.5, 8); return; } if (this.goalName === 'treat' && this.plan.length) return; if (this.scare > 0) return; const p = 0.55 + this.T.greedy * 0.4 + this.n.trust / 300; if (Math.random() < p) { this.clear(); this.goalName = 'treat'; this.do('sniff', rand(0.3, 0.9), { look: () => (this.c.treats[0] ? this.c.treatPos(this.c.treats[0]) : null) }); this.call(() => this.treatPlan()); } }
  notice(x, _k, it) { if (this.mode !== 'auto' || this.asleep) return; if (it && this.n.food < 82 && Math.random() < 0.7 && this.c.canUse(it, this.uid)) { this.clear(); this.goalName = 'eat'; this.do('sniff', 0.6, { look: () => [x, this.y - 60], start: () => { this.dir = x > this.x ? 1 : -1; } }).call(() => { const q = this.plan.splice(1); this.eatPlan(it); this.plan.push(...q); }); } else if (Math.random() < 0.6) { this.clear(); this.do('look', 1.4, { look: () => [x, this.y - 60], start: () => { this.dir = x > this.x ? 1 : -1; } }); } }
  heard(x, k, it) {
    if (this.mode !== 'auto') return; const T = this.T; const hab = (this.run.fam['snd:' + (it?.id || '')] || 0) / 100; const s = k * (0.4 + T.noise) * (1.4 - T.brave * 0.6) * (1 - hab * 0.7) * (this.asleep ? 0.5 * (1 - this.c.fxc.quiet * 0.6) : 1); this.run.fam['snd:' + (it?.id || '')] = Math.min(100, hab * 100 + 4 * (0.5 + T.adapt)); this.attn = 1; if (this.t - (this.heardT || -9) < 1.2) return; this.heardT = this.t;
    if (this.asleep) { if (Math.random() < s * 1.6) this.wake(true, 'ruido'); return; } if (s > 0.42) return this.startle(clamp(s)); if (this.goalName === 'treat' || this.goalName === 'eat') return; const like = T.curiosity * 0.5 + T.play * 0.4 + this.n.trust / 400; if (Math.random() < like) { this.clear(); this.goalName = 'heard'; this.do('look', 0.7, { look: () => [x, this.y - 70], start: () => { this.dir = x > this.x ? 1 : -1; if (k < 0.4) this.say('?', 1); } }); if (it && ITEM[it.id].mount === 'loose') this.call(() => this.playPlan(it)); else if (it) this.go(it.x + this.side(it.x, 180) * 180, { tgt: it.uid }).do('sniff', 1.4, { look: () => [it.x, this.y - 60], face: () => it.x }); } else { this.clear(); this.do(Math.random() < 0.4 ? 'rear' : 'look', 1.2, { look: () => [x, this.y - 70], start: () => { this.dir = x > this.x ? 1 : -1; } }); }
  }
  knock(it) { if (this.inside === it.uid) { if (this.asleep) { if (Math.random() < 0.55) this.wake(true, 'toc'); } else { this.clear(); this.inside = it.uid; this.do('look', 1.6, { start: () => { this.inside = it.uid; this.say('?', 1.4); } }).call(() => { this.inside = null; }); } } else this.heard(it.x, 0.2, it); }
  startle(k = 0.6) {
    if (this.mode !== 'auto' || this.scare > 0) return; const T = this.T; this.scare = 3; if (this.asleep) { this.wake(true, 'susto'); return; } const ins = this.inside; this.clear(); this.inside = ins; this.n.calm = clamp(this.n.calm - 5 * k, 0, 100); this.snd('squeak', { v: 0.4 }); this.hopNow(26 * k); this.attn = 1.4; if (T.brave > 0.68) this.do('freeze', 1.1, { start: () => this.say('!', 1) }).do('stare', 1.6); else if (T.hide > 0.45 || k > 0.75) { this.do('freeze', 0.45, { start: () => this.say('!', 0.9) }); if (!ins) this.call(() => { const q = this.plan.splice(1); this.hidePlan(rand(5, 11), true); this.plan.push(...q); }); else this.do('hide', 5); } else this.do('freeze', rand(1.4, 3), { start: () => this.say('!', 1) }).do('scared', rand(1, 2.4)).do('look', 2);
  }
  /** caricia: v es la intensidad del roce (0..1) */
  pet(v, x) {
    if (this.mode !== 'auto') return; const T = this.T, n = this.n; if (this.asleep) { this.petT += v; if (this.petT > 14) { this.petT = 0; if (Math.random() < 0.25) this.wake(false, 'mimo'); } this.happyT = 0.6; this.every(1.2, () => this.c.fx.burst('hearts', this.X, this.Y - 80, 1, { z: this.z })); return; }
    if (n.trust < 22 && T.brave < 0.55 && !this.petOk && Math.random() < 0.5) { this.petOk = true; this.startle(0.4); return; } if (this.scare > 0) return; this.petT += v; this.happyT = 1; if (!this.petting) { this.petting = true; this.clear(); this.goalName = 'pet'; this.do('hug', 60, { act: 'rest', pet: true }); }
    this.every(0.55, () => { this.c.fx.burst('hearts', this.x, this.y - 130, 1, { z: this.z }); const fat = clamp(1 - (this.petFat || 0) / 60, 0.05, 1); this.petFat = Math.min(70, (this.petFat || 0) + 1); this.c.g.trust(this.run, 0.16 * fat * (0.5 + T.social)); this.joy(0.35 * fat); n.calm = clamp(n.calm + 0.5 * fat, 0, 100); this.c.g.p.stats.pets = (this.c.g.p.stats.pets || 0) + 0.25; if (Math.random() < 0.3) this.snd('happy'); });
  }
  petEnd() { if (!this.petting) return; this.petting = false; if (this.plan[0]?.pet) this.clear(); this.c.g.p.stats.pets = Math.round((this.c.g.p.stats.pets || 0) * 4) / 4; this.c.g.checkAch(); if (this.petFat > 45 && this.T.indep > 0.55) this.do('sulk', 1.4, { start: () => this.say('ok', 1.2) }); else this.do(pick(['sit', 'groomNose', 'look', 'shakeOff', 'stretch']), 1.2); }
  // cogerlo y soltarlo
  grab(x, y) { if (this.asleep) this.wake(true, 'coger'); this.clear(); this.mode = 'held'; this.level = 'g'; this.act = 'rest'; this.hx = x; this.hy = y; this.snd('squeak'); this.heldT = 0; this.goalName = ''; this.c.phys.freeHam(this.body, true); this.body.b.setGravityScale(0); }
  drag(x, y) { this.hx = clamp(x, 70, this.W - 70); this.hy = clamp(y, -this.c.H + 70, this.c.ground(this.x, this.z) - 60); }
  /** al soltarlo cae con la velocidad que llevaba: si es suave, de pie; si va lanzado, rodando */
  drop() { if (this.mode !== 'held') return; const q = this.body.b.getLinearVelocity(), vx = clamp(q.x * PX, -900, 900), vy = clamp(q.y * PX, -900, 700), sp = Math.hypot(vx, vy); if (sp > 520) this.tumbleStart(vx, vy); else this.fallStart(vx, vy); if (this.heldT > 6 || sp > 600) { this.c.g.trust(this.run, -0.6); this.n.calm = clamp(this.n.calm - 3, 0, 100); } }
  fallStart(vx = 0, vy = 0) { this.clear(); this.mode = 'fall'; this.level = 'g'; this.airT = 0; this.topY = this.y; this.c.phys.freeHam(this.body, true); this.body.b.setLinearVelocity({ x: vx / PX, y: vy / PX }); }
  tumbleStart(vx = 0, vy = 0) { this.clear(); this.mode = 'tumble'; this.level = 'g'; this.calmT = 0; this.tumT = 0; this.act = 'rest'; const P = this.c.phys; P.freeHam(this.body, true, true); this.body.b.setLinearVelocity({ x: vx / PX, y: vy / PX }); this.body.b.setAngularVelocity(vx / 160); }
  /** vuelve a tener las patas en el suelo */
  stand() { this.mode = 'auto'; this.goalName = ''; this.c.phys.freeHam(this.body, false); this.v = 0; this.spin = Math.atan2(Math.sin(this.spin), Math.cos(this.spin)); const p = this.c.plats().find((q) => this.x > q.a && this.x < q.b && Math.abs(this.y - q.y) < 60); this.level = p ? p.id : 'g'; this.freeSpot(); }
  noise(dt) {
    const m = this.c.io.mic; if (!m?.on || this.mode !== 'auto') return; const T = this.T, run = this.run; const sens = (0.35 + T.noise * 0.9) * (1 - (run.noiseAdapt || 0) * 0.6) * (this.housed() ? 1 - this.c.fxc.quiet * 0.55 : 1) * (this.asleep ? 0.75 : 1); const e = m.excess * sens, s = m.sudden * sens; run.noiseAdapt = clamp((run.noiseAdapt || 0) + (m.excess > 0.15 ? dt / 1500 * (0.4 + T.adapt) : -dt / 9000));
    if (s > 0.62) { m.sudden = 0; if (this.asleep) { if (Math.random() < 0.75) this.wake(true, 'ruido'); } else this.startle(clamp(s)); } else if (s > 0.2 && !this.asleep && this.scare <= 0 && this.t - (this.earT || -9) > 5) { this.earT = this.t; m.sudden = 0; if (!['eat', 'treat'].includes(this.goalName) || Math.random() < 0.3) { this.clear(); this.goalName = 'heard'; this.do(T.curiosity > 0.5 && this.n.trust > 30 ? 'beg' : 'look', 1.8, { start: () => this.say('?', 1.4) }); } } else if (s > 0.2 && this.asleep) { m.sudden = 0; this.twitch = 0.6; }
    if (e > 0.4 && m.loudFor > 2.2) { this.n.calm = clamp(this.n.calm - dt * 0.35 * e, 0, 100); if (!this.asleep && this.goalName !== 'cover' && this.scare <= 0) { this.clear(); this.goalName = 'cover'; if (T.hide > 0.4) this.hidePlan(8, true); else this.do('scared', 3); } } this.loudDanger = e > 0.75 && m.loudFor > 8 ? 0.00012 : 0;
  }
  housed() { const it = this.inside && this.c.item(this.inside); return !!it && ITEM[it.id].cat === 'refugio'; }
  tilt(dt) {
    const c = this.c, gx = c.gx, gy = c.gy, sh = c.io.tilt.shake, a = Math.atan2(gx, Math.max(0.01, gy)), A = Math.abs(a); this.tiltA = a; if (this.mode !== 'auto') return; const house = this.housed(); const lim = 0.74 + this.T.brave * 0.1 + (house ? 0.25 : 0);
    if (A > lim || gy < 0.3 || sh > 0.72) { this.startleTilt = 0; this.tumbleStart(gx * 160, gy < 0 ? -200 : -80 * sh); this.snd('squeak'); return; } if (sh > 0.3 && this.scare <= 0) { this.startle(clamp(sh + 0.2)); } if (A > 0.2) { this.leanT = (this.leanT || 0) + dt; if (this.asleep) { if (A > 0.34 && this.leanT > 1.4) this.wake(true, 'inclinado'); return; } if (!house && this.airY == null) { const slip = Math.sin(a) * (A > 0.42 ? 210 : 70) * (1.25 - this.T.brave * 0.5); this.slip = slip; } if (A > 0.34 && this.goalName !== 'lean') { this.clear(); this.goalName = 'lean'; this.dir = a > 0 ? -1 : 1; if (this.leanT > 0.1 && this.T.hide > 0.55 && Math.random() < 0.5) this.hidePlan(5, true); else this.do('balance', 1.4, { start: () => { if (Math.random() < 0.4) this.say('!', 0.9); } }); } else if (A > 0.34 && this.goalName === 'lean' && !this.plan.length) this.do('balance', 1); } else { this.leanT = 0; this.slip = 0; if (this.goalName === 'lean' && !this.plan.length) this.goalName = ''; }
  }
  reactNeeds() { const n = this.n; this.petFat = Math.max(0, (this.petFat || 0) - 0.25); if (this.mode !== 'auto' || this.asleep) return; const low = n.food < 26 ? 'hambre' : n.water < 26 ? 'sed' : n.clean < 18 ? 'limpio' : null; if (low && !this.bubble && Math.random() < 0.05) this.say(low, 3); }

  // ---------- sucesos ----------
  happening(h) {
    const wasAsleep = this.asleep, ins = this.inside, back = this.x, c0 = this.c; this.clear(); this.inside = ins; if (wasAsleep) this.act = 'sleep'; this.goalName = 'ev'; let first = true; for (const [pose, secs, o = {}] of h.script) { const f = first; first = false; const st = () => { if (f) { const isNew = this.c.g.seeHappening(h.id); emit('happening', { h, isNew, ham: this.run }); this.joy(1); } if (o.b) this.say(o.b, Math.min(secs, 3.4)); if (o.s) this.snd(o.s); const m = this.mouth(); if (o.p === 'snot') this.snot = secs; else if (o.p) this.c.fx.burst(o.p, o.p === 'puff' ? this.x - this.dir * 60 : o.p === 'dig' ? this.x + this.dir * 60 : m[0], o.p === 'dig' || o.p === 'puff' ? this.y - 14 : m[1], o.p === 'sneeze' ? 16 : 7, { z: this.z, dir: o.p === 'dig' ? -this.dir : this.dir }); };
      if (o.at && !ins && this.level === 'g') { const q = o.at === 'pal' ? this.nearPal() : o.at === 'wall' ? { x: this.x < this.W / 2 ? 0 : this.W } : c0.home.items.find((i) => i.on && (o.at.startsWith('i:') ? i.id === o.at.slice(2) : ITEM[i.id].cat === o.at.slice(4))); if (q) { const w = o.at === 'wall' ? 92 * this.k + 24 : o.at === 'pal' ? 150 : 110 + (ITEM[q.id]?.w || 60) / 2, s = o.at === 'wall' ? (q.x ? -1 : 1) : this.side(q.x, w), to = q.x + s * w; this.go(clamp(to, 84, this.W - 84), { z: o.at === 'pal' ? q.z : 0.3, lvl: 'g', soft: true, max: 6 }).face2(q.x); } }
      if (o.hop) { const s0 = st; this.do(pose, secs, { start: () => { s0(); this.hopNow(o.hop); }, act: 'rest' }); } else if (o.go && !ins && this.level === 'g') { const d = this.x > this.W / 2 ? -1 : 1; if (o.go === 'zoom') { for (let i = 0; i < 3; i++) this.plan.push({ k: 'go', x: i % 2 ? rand(130, 400) : rand(this.W - 400, this.W - 130), z: rand(0.06, 0.3), run: true, fast: 1.4, lvl: 'g', steady: true, start: i ? null : st }); } else this.plan.push({ k: 'go', x: clamp(back + d * (o.go === 'back' ? -1 : 1) * 240, 90, this.W - 90), z: this.z, lvl: 'g', run: o.go === 'fwd', back: o.go === 'back', steady: true, start: st }); } else this.do(pose, secs, { start: st, act: wasAsleep ? 'sleep' : 'rest', hold: o.j }); }
  }
  nearPal() { let b = null, d = 1e9; for (const o of this.c.actors) { if (o === this || o.hidden || o.inside || o.level !== 'g') continue; const q = Math.abs(o.x - this.x); if (q < d) { d = q; b = o; } } return b; }
  tryHappening(big) { const c = this.c; const w = { run: this.run, items: c.home.items, hams: c.actors.length, lv: c.home.lv, at: new Date(c.now), asleep: this.asleep, act: this.act, shake: false, noise: false }; const seen = c.g.p.seen, q = this.T.quirk; const h = weighted(HAPPENINGS, (x) => (check(x.cond, w) && (this.asleep === /asleep/.test(x.cond)) ? x.w * (seen[x.id] ? 1 : 1.8) * (this.lastEv === x.id ? 0.1 : 1) * (x.id.includes(q === 'philos' ? 'philos' : q) ? 3 : 1) : 0)); if (h) { this.lastEv = h.id; this.happening(h); } void big; }

  // ---------- bucle ----------
  every(s, f) { if (this.t >= (this.ev1 || 0)) { this.ev1 = this.t + s; f(); } } every2(s, f) { if (this.t >= (this.ev2 || 0)) { this.ev2 = this.t + s; f(); } }
  hopNow(h = 46) { this.hop = 1; this.hopH = h; }
  /** objeto que está usando o tiene pegado, para que los sucesos tengan que ver con lo que pasa */
  nearId() { const u = this.goal?.uid || this.inside || this.on, it = u && this.c.item(u); if (it) return it.id; let b = null, d = 260; for (const i of this.c.home.items) if (i.on && i.x != null && Math.abs(i.x - this.x) < d) { d = Math.abs(i.x - this.x); b = i.id; } return b; }
  riskAct() { return this.ride ? 'skate' : this.drive ? 'wheel' : this.level !== 'g' ? 'high' : this.act; }

  /** paso fijo: intención → fuerza limitada sobre el cuerpo */
  fixed(h) {
    this.keep(); this.t += h; this.scare = Math.max(0, this.scare - h); this.happyT = Math.max(0, this.happyT - h); this.puff = Math.max(0, this.puff - h * 0.05); this.danger = 0; this.noise(h); this.tilt(h); if (this.loudDanger) { this.danger = this.loudDanger; this.dangerKind = 'noise'; } this.mvx = this.mvz = 0; this.wantTh = null; const M = this.mode, b = this.body.b, v = b.getLinearVelocity(); let pose = this.want;
    if (M === 'held') { this.heldT += h; const p = b.getPosition(), dx = this.hx - p.x * PX, dy = this.hy + 40 * this.k - p.y * PX, lim = 2600; b.setLinearVelocity({ x: clamp(dx * 14, -lim, lim) / PX, y: clamp(dy * 14, -lim, lim) / PX }); this.spin = approach(this.spin, clamp(v.x / 15, -0.5, 0.5), 8, h); this.setZ(approach(this.z, 0.25, 6, h)); this.want = 'dangle'; this.steer(h); return; }
    if (M === 'tumble') { this.want = 'tumble'; return; } if (M === 'fall') { this.airT += h; this.want = this.airT > 0.12 ? 'jump' : this.want; this.spin = approach(this.spin, 0, 9, h); this.steer(h); return; }
    this.checkGoal(); pose = this.runPlan(h) || pose; this.spin = this.airSpin || approach(Math.abs(this.spin) > 5 ? 0 : this.spin, 0, 10, h); this.events(h); this.steer(h); pose = this.shuffle(pose, h); this.want = pose; if (this.drive) { this.wheelStep(h); return; }
    // empuje con fuerza limitada: contra una pared o una pelota atascada, el cuerpo cede en vez de atravesarla
    this.iw = this.mvx; this.apart(h); const wx = this.mvx + (this.slip && this.airY == null ? this.slip : 0), a = 34 * h, nvx = v.x + clamp(wx / PX - v.x, -a, a); this.wx = wx; if (!isFinite(nvx + this.mvz)) { this.mvx = this.mvz = this.slip = this.v = 0; this.clear(); this.teleport(); return; } const ty = this.footY(), y = this.hard ? ty : this.y + clamp(approach(this.y, ty, this.airY != null || this.hop > 0 ? 9 : 22, h) - this.y, -9, 12), py = b.getPosition().y * PX + BODY * this.k; this.ny = y; b.setLinearVelocity({ x: nvx, y: clamp((y - py) / h, -2400, 2400) / PX }); if (this.mvz) this.setZ(clamp(this.z + (this.mvz * h) / ZW, 0, 1)); this.body.ghost = this.airY != null || this.ghost > 0 || !!this.ride; this.body.use = this.goal?.uid && ITEM[this.c.item(this.goal.uid)?.id]?.mount !== 'loose' ? this.goal.uid : this.ride || null; this.ghost = Math.max(0, (this.ghost || 0) - h);
  }
  /** dos hámsteres nunca ocupan el mismo sitio: si se arriman demasiado, se hacen a un lado sin golpes */
  apart(h) {
    for (const o of this.c.actors) { if (o === this || o.level !== this.level || o.mode !== 'auto' || (o.drive && !this.drive) || this.ghost > 0) continue; const dx = this.x - o.x, dz = (this.z - o.z) * ZW, R = 52 * (this.k + o.k) * 0.86, d = Math.hypot(dx, dz * 1.5); if (d >= R) continue; const q = (1 - d / R) * 260, sx = d > 1 ? dx / d : this.uid > o.uid ? 1 : -1, sz = d > 1 ? (dz * 1.5) / d : 0.5; const still = this.asleep || this.inside || this.on ? 0.15 : 1; this.mvx += sx * q * still; if (!this.inside && !this.on) this.mvz += (Math.abs(sz) < 0.25 ? (this.uid > o.uid ? 0.5 : -0.5) : sz) * q * 0.8 * still; } void h;
  }
  setZ(z) { this.z = z; this.c.phys.setZ(this.body, z); }
  /** altura a la que deben estar los pies */
  footY() { const c = this.c; if (this.airY != null) return this.airY; if (this.level === 'r') { const p = c.plat(this.rampId); if (!p) { this.level = 'g'; return c.ground(this.x, this.z); } return lerp(p.ry, p.y, clamp((this.x - p.rx) / (p.x1 - p.rx))); } if (this.level !== 'g') { const p = c.plat(this.level); if (p) return p.y; this.level = 'g'; } if (this.onSaw) { const it = c.item(this.onSaw), u = it && c.phys.furn.get(it.uid), d = this.x - (it?.x ?? 0); if (u && Math.abs(d) < 160) return u.y + shapeOf(it.id).plank.y - 6 + Math.tan(c.state(it.uid).angle) * d; } if (this.ride) { const u = c.phys.bodies.get(this.ride); if (u) return u.b.getPosition().y * PX - 12; } return c.surfaceY(this.x, this.z, this.on); }

  // ---------- rueda ----------
  /** Dentro de la rueda el hámster está en un punto del aro (phi). Sus patas mueven el aro y su peso lo frena o lo acelera, como un péndulo */
  enterWheel(it) { const s = this.c.state(it.uid), u = this.c.phys.furn.get(it.uid); if (!u || (s.rider && s.rider !== this.uid) || Math.abs(this.x - u.x) > 70 || Math.abs(this.z - u.z) > 0.12) return false; s.rider = this.uid; this.drive = it.uid; this.inside = it.uid; this.phi = clamp((this.x - u.x) / 130, -0.3, 0.3); this.leg = 0; this.tv = 0; return true; }
  wheelStep(h) {
    const it = this.c.item(this.drive), u = it && this.c.phys.furn.get(it.uid); if (!u) { this.leaveWheel(); return; } const s = this.c.state(it.uid), ring = u.sh.ring, R = ring ? ring.R : 132, A = 10, B = 0.42; let leg;
    if (this.limp) leg = s.vs * R * 0.04; else { const ph = clamp((this.tv - s.vs) * 0.3 + (B * this.tv) / A, -0.42, 0.42); leg = s.vs * R + R * 5 * (ph - this.phi); } this.leg = approach(this.leg, clamp(leg, -760, 760), 14, h); const q = this.leg / R - s.vs; this.phi += q * h; s.vs += (A * Math.sin(this.phi) - B * s.vs) * h; if (Math.abs(this.phi) > 1.35 && !this.limp) this.limp = 0.8; if (this.limp) { this.limp -= h; if (this.limp <= 0 && Math.abs(this.phi) < 0.7) this.limp = 0; else if (this.limp <= 0) this.limp = 0.05; } this.phi = clamp(this.phi, -2.3, 2.3);
    this.adv += Math.abs(this.leg) * h; this.v = Math.abs(this.leg); if (Math.abs(this.leg) > 30 && !this.limp) this.dir = Math.sign(this.leg); const tx = ring ? u.x + R * Math.sin(this.phi) : u.x + Math.sin(this.phi) * 60, ty = ring ? u.y + ring.cy + R * Math.cos(this.phi) : u.y - (u.sh.disc?.h || 100); this.x = approach(this.x, tx, 18, h); this.y = this.ny = approach(this.y, ty, 18, h); this.setZ(approach(this.z, u.z, 8, h)); this.body.use = it.uid; this.body.b.setTransform({ x: this.x / PX, y: (this.y - BODY * this.k) / PX }, 0); this.body.b.setLinearVelocity({ x: 0, y: 0 });
  }

  /** ¿han movido lo que estaba usando? Si va encima o dentro, viaja con ello; si no, cambia de planes */
  checkGoal() { const g = this.goal; if (!g) return; const it = this.c.item(g.uid); if (!it) return; if (ITEM[it.id].mount === 'loose') return; const d = it.x - g.x; if (Math.abs(d) < 24) return; g.x = it.x; const in_ = this.inside === g.uid || this.on === g.uid || this.drive === g.uid; for (const s of this.plan) if (s.k === 'go' && (s.tgt === g.uid || s.direct)) { s.x += d; s.re = 0; s.path = null; } if (in_) { if (this.asleep) { if (Math.random() < 0.5) this.wake(true, 'mudanza'); } else if (!this.drive) this.say('!', 1); return; } if (this.plan[0]?.k === 'do') { this.clear(); this.goalName = ''; this.do('freeze', 0.5, { start: () => this.say('?', 1.2) }).do('look', 1, { look: () => [it.x, this.y - 60], face: () => it.x }); } }
  events(h) {
    this.nextEv -= h; if (this.nextEv <= 0) { this.nextEv = rand(90, 260) * (this.asleep ? 1.7 : 1) * (1.3 - this.T.silly * 0.5); if (this.scare <= 0 && !this.petting && !['treat', 'eat', 'drink', 'lean', 'cover', 'crumb', 'pal'].includes(this.goalName) && !this.drive && this.airY == null && this.level === 'g' && !this.ride && !this.onSaw && !this.on) this.tryHappening(); } if (!this.asleep) return;
    if (this.smelling) { this.smelling -= h; if (this.smelling <= 0) { this.smelling = 0; if (this.c.treats.length && (this.n.food < 92 || this.T.greedy > 0.5)) { this.wake(false, 'chuche'); this.call(() => { const q = this.plan.splice(1); this.goalName = 'treat'; this.treatPlan(); this.plan.push(...q); }); } } } this.every2(3.4, () => { const m = this.mouth(); this.c.fx.burst('z', m[0], m[1] - 40, 1, { z: this.z }); if (Math.random() < 0.3) this.snd('snore', { v: 0.05 }); });
  }

  /** después del motor físico: dónde ha acabado de verdad */
  after(h) {
    const b = this.body.b, p = b.getPosition(), v = b.getLinearVelocity(), c = this.c, k = this.k; if (this.mode === 'tumble') { this.afterTumble(h, p, v); return; }
    if (this.mode === 'held' || this.mode === 'fall') { this.x = p.x * PX; this.y = p.y * PX + BODY * k; if (this.mode === 'held') { this.pitch = approach(this.pitch, 0, 8, h); return; } this.topY = Math.min(this.topY, this.y); const pl = c.plats().find((q) => this.x > q.a && this.x < q.b && this.y > q.y - 6 && this.oy <= q.y + 14), gy = pl ? pl.y : c.surfaceY(this.x, this.z); if (v.y >= -0.2 && this.y >= gy - 5) this.land(gy); else if (this.airT > 4) this.land(this.y); return; }
    if (this.drive) { this.pitch = approach(this.pitch, -this.phi, 16, h); return; }
    let nx = clamp(p.x * PX, 60, this.W - 60); const lim = Math.max(8, Math.abs(this.wx || 0) * h * 1.7); /* si algo lo saca de donde estaba, se aparta andando y no de un salto */ if (Math.abs(nx - this.x) > lim) { nx = this.x + Math.sign(nx - this.x) * lim; b.setTransform({ x: nx / PX, y: p.y }, 0); } const real = (nx - this.x) / h; this.x = nx; this.y = this.ny; const u = this.inside || this.on ? c.phys.furn.get(this.inside || this.on) : null; if (u?.live && Math.abs(u.x - u.px) > 0.05) { this.x += u.x - u.px; b.setTransform({ x: this.x / PX, y: p.y }, 0); }
    // bloqueado: quiere avanzar y no avanza
    if (Math.abs(this.iw) > 36 && Math.abs(real) < Math.abs(this.iw) * 0.35) { this.blockT += h; if (this.blockT > 0.45) this.blocked(); } else this.blockT = Math.max(0, this.blockT - h * 2);
    this.hop = Math.max(0, this.hop - h * 2.6); const flat = this.level !== 'g' || this.airY != null || (this.on && c.item(this.on)?.id === 'tower'); let t = this.hang ? this.hangA || 0 : 0; if (this.level === 'r') { const q = c.plat(this.rampId); if (q) t = Math.atan2(q.y - q.ry, q.x1 - q.rx); if (Math.abs(t) > Math.PI / 2) t -= Math.sign(t) * Math.PI; } else if (this.onSaw) t = c.state(this.onSaw).angle; else if (!flat) { const d = 30 * k; t = Math.atan2(c.surfaceY(this.x + d, this.z, this.on) - c.surfaceY(this.x - d, this.z, this.on), 2 * d); } this.pitch = approach(this.pitch, clamp(t, -0.62, 0.62), 10, h); this.refuge();
  }
  land(gy) { const fell = gy - this.topY; this.y = this.ny = gy; this.stand(); this.teleport(); this.snd(fell > 200 ? 'bonk' : 'step'); this.c.fx.burst('dust', this.x, this.y - 4, fell > 200 ? 6 : 2, { z: this.z }); if (fell > 420) this.do('crouch', 0.35).do('dizzy', rand(0.8, 1.6)).do('shakeOff', 0.6); else this.do('crouch', 0.3).do(pick(['look', 'groomNose', 'shakeOff', 'stand']), rand(0.7, 1.3)); }
  /** no puede pasar: para, mira y cambia de idea en vez de empujar sin fin */
  blocked() {
    this.blockT = 0; this.v = 0; const s = this.plan[0]; this.blocks = (this.blocks || 0) + 1; let moved = false; for (const [, u] of this.c.phys.bodies) if (u.it.uid !== s?.tgt && Math.abs(u.z - this.z) < 0.2 && Math.abs(u.b.getPosition().x * PX - this.x) < u.r + 90 * this.k) { /* lo aparta hacia el lado con sitio, nunca hacia donde él quiere pasar */ const g = u.z === this.z ? 1 : Math.sign(u.z - this.z), q = this.z + g * 0.3 > 0.05 && this.z + g * 0.3 < 0.92 ? g : -g, z1 = clamp(this.z + q * 0.3, 0.06, u.sh?.basin ? 0.42 : 0.9); /* el cuenco nunca acaba escondido detrás de un mueble */ u.vz = (z1 - u.z) * 3.4; moved = true; } for (const o of this.c.actors) if (o !== this && Math.abs(o.x - this.x) < 110 && Math.abs(o.z - this.z) < 0.16 && o.mode === 'auto' && !o.asleep && o.plan[0]?.k === 'go') o.pause = Math.max(o.pause, 0.5);
    if (s?.stuck) { s.stuck(); return; } if (s?.k === 'go') { s.re = 0; s.path = null; s.bump = (s.bump || 0) + 1; if (s.bump > 2) { this.clear(); this.goalName = ''; this.do('stand', 0.3).do(pick(['sniff', 'look', 'sniffLow']), rand(0.6, 1.2)); } else { this.pause = moved ? 0.55 : 0.35; this.pausePose = moved ? 'push' : 'sniff'; if (moved && s.bump < 2) s.bump = Math.max(0, s.bump - 0.5); } }
  }
  afterTumble(h, p, v) {
    const c = this.c, sh = c.io.tilt.shake, sp = v.length(), a = this.body.b.getAngle(), up = BODY * this.k; this.x = p.x * PX; this.y = p.y * PX + up; this.spin = a; this.pitch = 0; this.setZ(approach(this.z, 0.28, 6, h)); this.tumT += h; if (sp > 3.4) this.every(0.5, () => c.fx.burst('stars', this.x, this.y - 70, 2, { z: 0.25 })); if (sh > 0.62 && this.tumT > 2.4) { this.danger = 0.0009 * sh; this.dangerKind = 'shake'; }
    this.n.calm = clamp(this.n.calm - h * (0.5 + sh), 0, 100); const still = Math.abs(this.tiltA) < 0.36 && c.gy > 0.6 && sp < 0.7; this.calmT = still ? this.calmT + h : 0; if (this.calmT < 0.35 && !(this.tumT > 9 && still)) return; this.stand(); this.scare = 1.5; this.y = this.ny = this.footY(); this.body.b.setTransform({ x: this.x / PX, y: (this.y - up) / PX }, 0); this.run.st.tumbles = (this.run.st.tumbles || 0) + 1;
    if (this.tumT > 1.2) { this.do('dizzy', rand(1.4, 2.6)).do('shakeOff', 0.6).do('groom', 1.6, { act: 'groom' }); if (this.tumT > 4) c.g.trust(this.run, -0.4); if (Math.random() < 0.5) this.do('sulk', 1.6, { start: () => this.say('mmm', 1.4) }); } else this.do(pick(['look', 'groomNose', 'shakeOff']), 1.2);
  }

  /** fotograma: posición interpolada y animación */
  visual(dt, al) {
    this.X = lerp(this.ox, this.x, al); this.Y = lerp(this.oy, this.y, al); this.Z = lerp(this.oz, this.z, al); this.VTH = this.oth + wrap(this.th - this.oth) * al; this.SPIN = this.osp + (this.spin - this.osp) * al; this.PITCH = lerp(this.op, this.pitch, al); if (this.bubble && (this.bubble.t += dt) > this.bubble.life) this.bubble = null; if (this.snot > 0) this.snot -= dt; this.attn = Math.max(0, this.attn - dt * 0.5); for (let i = this.bites.length - 1; i >= 0; i--) if ((this.bites[i].t += dt * 5) > 1) this.bites.splice(i, 1); this.animate(this.want, dt); this.fit();
  }
  /** los cuatro círculos físicos siguen a la postura que se ve */
  fit() { const p = this.pose, k = this.k, c = this.mode === 'tumble' ? 1 : Math.cos(this.th), up = BODY * k, y = (v) => (v + p.lift) * k + up; if (this.mode === 'tumble') { const r = 44 * k; this.c.phys.fitHam(this.body, [[-8, 0, r], [0, 0, r], [8, 0, r], [0, 0, r * 0.9]]); return; } this.c.phys.fitHam(this.body, [[p.hx * k * c, y(p.hy), p.hr * k * 0.9], [p.bx * k * c, y(p.by), p.br * k * 0.88], [p.cx * k * c, y(p.cy), p.cr * k * 0.9], [p.hdx * k * c, y(p.hdy), 29 * k]]); }
  /** gira sobre sí mismo pasando por la vista frontal (o de espaldas) en vez de voltearse como un papel */
  steer(dt) {
    let want = this.wantTh; const s = this.plan[0]; if (want == null) { if (this.mode === 'auto' && s?.k === 'do') { const fx = s.face?.(); if (fx != null && Math.abs(fx - this.x) > 20) this.dir = fx > this.x ? 1 : -1; } want = this.dir > 0 ? 0 : Math.PI; if (this.mode === 'auto' && s?.k === 'do' && s.viewer && !FRONTAL.has(s.pose)) want = this.dir > 0 ? 0.92 : Math.PI - 0.92; } let d = wrap(want - this.th); if (Math.abs(d) > 2.2 && Math.sin(this.th + d / 2) < 0) d -= Math.sign(d) * TAU;
    const fast = this.scare > 0 || s?.run ? 1.7 : 1, max = (this.asleep ? 1.2 : 5.4) * this.tempo * fast; this.w = approach(this.w || 0, clamp(d * 8, -max, max), 16, dt); if (Math.abs(this.w * dt) > Math.abs(d)) { this.th = want; this.w = 0; } else this.th += this.w * dt; this.th = wrap(this.th); this.heading();
  }
  /** girar parado también se hace con pasitos */
  shuffle(pose, dt) { if (this.mode === 'auto' && !this.asleep && Math.abs(this.w) > 1.1 && !GAITS.has(pose) && this.airY == null && !this.scare) { this.adv += Math.abs(this.w) * 15 * dt * this.k; return 'walk'; } return pose; }
  animate(pose, dt) {
    if (pose !== this.pn) { if (!(GAITS.has(pose) && GAITS.has(this.pn))) this.ph = GAITS.has(pose) ? rand(0, TAU) : 0; this.mix.to(pose); this.pn = pose; } const mv = GAITS.has(pose); this.ph += mv ? (this.adv / ((STRIDE[pose] || 40) * this.k)) * TAU : dt * (this.asleep ? 1 : this.tempo); this.adv = 0; const base = this.mix.update(this.ph, dt); let look = null; const s = this.plan[0], at = !this.asleep && this.mode === 'auto' && (this.lookPt || s?.look?.()); if (at && isFinite(at[0] + at[1])) look = [clamp(((at[0] - this.x) * (this.face >= 0 ? 1 : -1)) / 260, -0.6, 1), clamp((at[1] - (this.y - 60 * this.k)) / 260, -1, 1)];
    const p = this.life.apply(base, dt, { asleep: this.asleep || s?.dozing, moving: mv, look, attn: this.attn, puff: this.puff }); { let q = 0; for (const k in p) q += p[k]; if (!isFinite(q)) { const L = this.life; for (const k in p) if (!isFinite(p[k])) p[k] = base[k] || 0; L.gx = L.gy = L.hx = L.hy = L.tx = L.ty = 0; } } // un dato malo no puede dejar la escena a medias
    if (this.happyT > 0 && !this.asleep) { p.happy = 1; p.blush = 1; } else if (!this.asleep) { if (this.n.energy < 22) p.eye = Math.min(p.eye, 0.55); if (this.n.joy < 25 || this.n.health < 30) { p.ear -= 0.35; p.smile -= 0.7; } } if (this.twitch > 0) { this.twitch -= dt; p.ear += 0.5; }
    this.pose = p;
  }
  gait(s) { const v = this.v / this.k, g = this.g || 'walk'; if (s.back) return 'back'; if (s.gait === 'creep' && v < 80) return 'creep'; const a = g === 'run' ? 185 : 215, b = g === 'walk' || g === 'creep' ? 128 : 108; return (this.g = v > a ? 'run' : v > b ? 'trot' : 'walk'); }
  runPlan(dt) {
    let guard = 0; while (guard++ < 12) {
      const s = this.plan[0]; if (!s) { if (this.goalName === 'lean' && Math.abs(this.tiltA) > 0.34) return 'balance'; this.act = 'rest'; this.think(); if (!this.plan.length) return 'sit'; this.stepT = 0; continue; }
      if (!s.on) { s.on = true; this.stepT = 0; s.start?.(); if (this.plan[0] !== s) continue; if (s.k === 'do') { this.act = s.act || 'rest'; this.hold = s.hold || (s.act === 'eat' ? this.hold : null); this.v = 0; } else if (s.k !== 'call') this.act = 'walk'; }
      if (s.k === 'call') { s.f(); const i = this.plan.indexOf(s); if (i >= 0) this.plan.splice(i, 1); continue; }
      this.stepT += dt;
      if (s.k === 'do') {
        const stop = s.tick?.(dt); if (this.plan[0] !== s) continue;
        if (stop || this.stepT >= s.secs) { s.end?.(); this.plan.shift(); if (s.act === 'sleep' && this.run.macro?.asleep && this.c.now < this.run.macro.until && this.n.food > 20 && this.n.water > 20) { const next = Math.random() < 0.12 ? pick(['sleep', 'sleepFlat', s.pose]) : s.pose; this.plan.unshift({ k: 'do', pose: next, secs: rand(20, 40), act: 'sleep', on: true }); this.stepT = 0; return next; } if (s.act === 'sleep' && !this.plan.length) { const M = this.run.macro; M.asleep = false; M.until = this.c.now + rand(12, 40) * MIN; const a = this.act; this.act = 'sleep'; const ins = this.inside; this.wake(false, 'solo'); this.run.macro.until = M.until; this.inside = ins; this.act = a === 'sleep' ? 'rest' : a; } continue; }
        if (s.pose === 'wheel') { if (this.limp) return 'tumble'; const v = Math.abs(this.leg || 0) / this.k; return v > 190 ? 'wheel' : v > 110 ? 'trot' : v > 14 ? 'walk' : 'stand'; } return s.pose;
      }
      if (s.k === 'ramp') {
        const g = this.c.plat(s.id); if (!g) { this.clear(); this.level = 'g'; continue; } this.level = 'r'; this.rampId = s.id; const tx = s.up ? g.x1 - Math.sign(g.x1 - g.rx) * -18 : g.rx, d = tx - this.x, sg = Math.sign(d) || this.dir; this.dir = sg; this.wantTh = sg > 0 ? 0 : Math.PI; const al = Math.max(0, Math.cos(wrap(this.wantTh - this.th))); this.v = approach(this.v, (s.up ? 86 : 104) * this.tempo * al, 5, dt); this.mvx = sg * Math.min(this.v, Math.abs(d) / dt); this.adv += Math.abs(this.mvx) * dt * 1.35; this.mvz = clamp((0.39 - this.z) * ZW * 4, -120, 120); if (Math.abs(d) < 5) { this.level = s.up ? s.id : s.from; this.plan.shift(); continue; } if (s.up && Math.random() < dt * 0.25) this.snd('step'); return s.up ? 'climb' : 'walk';
      }
      if (s.k === 'go') { const r = this.travel(s, dt); if (r === null) continue; return r; }
      this.plan.shift();
    } return 'sit';
  }
  /** avanza por la ruta: acelera, frena antes de llegar, gira antes de salir y hace pausas para olfatear */
  travel(s, dt) {
    if (s.alive && !s.alive()) { this.plan = []; this.release(); return null; } const free = s.direct || this.level !== 'g'; let tx = s.track ? clamp(s.track(), 84, this.W - 84) : s.x, tz = s.z ?? this.z; if (this.level !== 'g') { const g = this.c.plat(this.level); if (g) { tx = clamp(tx, g.a + 40, g.b - 40); tz = clamp(tz, 0.16, 0.9); } }
    s.re = (s.re ?? 0) - dt; if (!s.path || s.re <= 0 || (s.track && Math.abs(tx - s.px) > 24)) { s.re = s.track ? 0.35 : 0.8; s.px = tx; const inTarget = s.path?.length === 1 && s.tgt && s.last; if (!inTarget) { s.path = free ? [[tx, tz]] : route(this.c, this.x, this.z, tx, tz, { tgt: s.tgt, k: this.k, me: this }); s.last = false; } else s.path = [[tx, tz]]; }
    if (s.ghost) this.ghost = 0.2; let dx, dz, dist; for (;;) { const p = s.path[0]; dx = p[0] - this.x; dz = (p[1] - this.z) * ZW; dist = Math.hypot(dx, dz); if (s.path.length > 1 && dist < 16) { s.path.shift(); if (s.path.length === 1 && s.tgt) { s.last = true; s.onEnter?.(); } continue; } break; }
    if (s.tgt && this.level === 'g' && !this.pause && Math.abs(tx - this.x) < 190 && this.clearWay(s)) return 'push'; if (s.track && s.path.length === 1 && dist < 16 && Math.abs(tx - s.path[0][0]) > 12) { s.path = [[tx, tz]]; dx = tx - this.x; dist = Math.hypot(dx, dz); } let R = dist; for (let i = 1; i < s.path.length; i++) R += Math.hypot(s.path[i][0] - s.path[i - 1][0], (s.path[i][1] - s.path[i - 1][1]) * ZW); if ((s.path.length === 1 && dist < (s.soft ? 14 : 6)) || this.stepT > (s.max || 22)) { s.end?.(); const far = s.path.blocked || s.path[0].blocked ? Math.hypot(tx - this.x, (tz - this.z) * ZW) : R; /* sin camino libre no ha llegado, aunque la ruta se acabe */ if (s.tgt && !s.soft && far > (far === R ? 90 : 40)) { this.giveUp(s); return null; } this.plan.shift(); if (this.plan[0]?.k !== 'go') this.v *= 0.4; return null; }
    // paradas espontáneas: levanta la cabeza, huele y sigue
    if (this.pause > 0) { this.pause -= dt; this.v = approach(this.v, 0, 12, dt); if (this.v > 14) return this.step(s, dx, dz, dist, dt); return this.pausePose; }
    if (!s.steady && !s.run && !s.back) { s.pd = (s.pd ?? rand(160, 460) * (1.25 - this.T.curiosity * 0.5)) - this.v * dt; if (s.pd <= 0) { s.pd = rand(200, 620); if (R > 110) { this.pause = rand(0.35, 1.5) * (1.25 - this.T.energy * 0.5); this.pausePose = weighted([['sniffLow', 1 + this.T.curiosity], ['look', 1], ['stand', 0.7], ['rear', 0.25 + this.T.curiosity * 0.5], ['freeze', (1 - this.T.brave) * 0.8], ['scratch', 0.14], ['groomNose', 0.16]], (o) => o[1])[0]; } } }
    const e = 0.74 + this.n.energy / 280, base = s.run ? 385 : s.gait === 'creep' ? 58 : s.back ? 74 : 122 + this.T.energy * 58; let sp = base * e * (s.fast || 1) * this.tempo * clamp(R / (s.run ? 130 : 48), 0.26, 1); this.wantTh = Math.atan2(-dz, dx) + (s.back ? Math.PI : 0); const next = s.path[1]; if (next && dist < 70) { const a = Math.atan2(-(next[1] - s.path[0][1]) * ZW, next[0] - s.path[0][0]), k = Math.max(0.3, Math.cos(wrap(a - this.wantTh) * 0.7)); sp *= lerp(k, 1, dist / 70); } const al = Math.cos(wrap(this.wantTh - this.th)); sp *= al > 0.2 ? al : 0; const c = Math.cos(this.wantTh); if (Math.abs(c) > 0.25) this.dir = Math.sign(c);
    this.v = approach(this.v, sp, sp > this.v ? (s.run ? 5.5 : 4.2) : 8.5, dt); if (s.run) this.puff = Math.min(1, this.puff + dt * 0.16); return this.step(s, dx, dz, dist, dt);
  }
  /** algo suelto se ha quedado entre él y lo que quiere usar: lo aparta con la pata en vez de empujarlo contra ello */
  clearWay(s) {
    const it = this.c.item(s.tgt); if (!it || (s.swat || 0) >= 4) return false; const g = Math.sign(it.x - this.x) || 1; for (const [, u] of this.c.phys.bodies) { if (u.it.uid === s.tgt || u.sh?.basin) continue; const x = u.b.getPosition().x * PX, d = (x - this.x) * g; if (d < 0 || d > u.r + 74 * this.k || (it.x - x) * g < -20 || Math.abs(u.z - this.z) > 0.2) continue; const q = u.z < this.z ? (this.z > 0.34 ? -1 : 1) : this.z < 0.6 ? 1 : -1, z1 = clamp(this.z + q * 0.32, 0.06, 0.9); s.swat = (s.swat || 0) + 1; u.vz = (z1 - u.z) * 3.4; this.c.phys.push(u, -g * 0.5, -0.5); this.pause = 0.5; this.pausePose = 'push'; this.snd('step'); return true; } return false;
  }
  step(s, dx, dz, dist, dt) {
    const m = Math.min(dist, this.v * dt), ux = dx / (dist || 1), uz = dz / (dist || 1); this.mvx = (ux * m) / dt; this.mvz = (uz * m) / dt; this.adv += m; this.every2(clamp(30 / Math.max(40, this.v), 0.09, 0.5), () => this.snd('step')); if (s.run && this.v > 240) this.every(0.12, () => this.c.fx.burst('dust', this.x - this.dir * 50, this.y - 4, 1, { z: this.z }));
    // algo se ha cruzado: se detiene, lo mira y busca otro camino
    if (!s.direct && this.level === 'g' && !this.inside) { const nx = this.x + ux * m, nz = this.z + (uz * m) / ZW, o = obstacles(this.c, this.k, s.tgt, this).find((q) => !q.ramp && !inCore(q, this.x, this.z) && (inCore(q, nx, nz) || (Math.abs(dx) > 8 && inCore(q, nx + Math.sign(dx) * 20, nz)))); if (o) { this.mvx = this.mvz = 0; this.v = 0; s.re = 0; s.bump = (s.bump || 0) + dt * 6; if (s.bump > 4) { s.end?.(); this.giveUp(s); return 'look'; } } }
    if (this.v > 200 && dist < 60 && s.path?.length === 1) return 'brake'; return this.v < 5 ? (Math.abs(this.w) > 0.8 ? 'walk' : 'stand') : this.gait(s);
  }
  /** estar dentro de una casa o un túnel depende solo de dónde está el cuerpo; y si se queda parado en medio de un mueble, sale por su boca */
  refuge() {
    if (this.level !== 'g' || this.airY != null || this.ride || this.drive) return; let into = null; for (const cat of ['refugio', 'tunel']) for (const it of this.c.on(cat)) { const q = footprint(it), w = q && (q.x1 - q.x0) / 2, u = this.c.phys.furn.get(it.uid); if (q && Math.abs(this.x - (u?.x ?? it.x)) < w * (cat === 'tunel' ? 1.02 : 0.8) && this.z > q.z0 + 0.02 && this.z < q.z1) into = it.uid; } this.inside = into || (this.on ? this.inside : null); const s = this.plan[0]; if (into || !s || s.k !== 'do' || this.asleep || this.scare > 0 || s.off || this.on || this.onSaw || this.goal) return;
    const f = this.c.home.items.find((i) => { const m = ITEM[i.id]; if (m.mount === 'loose') return false; const q = footprint(i); return q && inCore(q, this.x, this.z); }); if (f) { s.off = true; const q = unstick(this.c, this.x, this.z, this.k); if (q) this.plan.unshift({ k: 'go', x: q[0], z: q[1], lvl: 'g', direct: true, steady: true, max: 3 }); }
  }
  /** no ha podido llegar: olvida el plan entero, mira lo que quería y se dedica a otra cosa */
  giveUp(s) { const it = s.tgt && this.c.item(s.tgt); this.clear(); this.goalName = ''; this.do('stand', 0.3).do(pick(['look', 'sniff', 'sniffLow']), rand(0.7, 1.4), it ? { look: () => [it.x, this.y - 60], face: () => it.x } : {}); }
  bond(o) { return (this.run.fam['pal:' + o.uid] || 0) / 100; }
  /** se come un grano de verdad: desaparece del cuenco y viaja a la boca */
  bite(g) { const r = this.c.food.take(g), it = r.uid && this.c.item(r.uid); if (it) it.fill = Math.max(0, it.fill - r.v); this.bites.push({ ...r, t: 0 }); this.n.food = clamp(this.n.food + r.v * CFG.need.foodGain, 0, 100); this.snd('crunch'); const m = this.mouth(); this.c.fx.burst('crumbs', m[0], m[1] + 16, 1, { z: this.z }); }
}
Object.assign(Actor.prototype, Plans, Plans2);
