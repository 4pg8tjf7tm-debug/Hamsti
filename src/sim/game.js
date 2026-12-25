// Núcleo del juego: perfil permanente, hogar en curso (una jaula y de uno a cinco hámsteres), sorteos, anuncios, recompensas, despedidas y recuperación.
// Sin dependencias de pantalla: se puede probar con Node.
import { clamp, secureRandom, uid, weighted } from '../core/math.js';
import { emit } from '../core/bus.js';
import { clock } from '../core/clock.js';
import { save, SAVE_V } from '../core/save.js';
import { CFG, DAY, H as HOUR } from '../data/config.js';
import { SKINS, SKIN, RARITIES, TOTAL_W } from '../data/skins.js';
import { ITEM, STARTER, THEMES } from '../data/items.js';
import { makeTraits, tagsOf } from '../data/traits.js';
import { CAGES, cageOf } from '../data/cages.js';
import { FINALS, FINAL, NEGLECT } from '../data/finals.js';
import { HAPPENINGS } from '../data/happenings.js';
import { ACHS } from '../data/achievements.js';
import { check } from './conditions.js';
import { cageFx, capOf, simulateAbsence, rewardFor, severities, wellbeing } from './needs.js';

export const newProfile = (now) => ({
  v: SAVE_V, created: now, lastSeen: now, coins: CFG.startCoins, skins: {}, pets: {}, seen: {}, ach: {}, theme: 'dorm', themes: ['dorm'], home: null, sel: null, draw: null, rewards: [], done: {}, ad: null, adDay: { d: '', n: 0 }, farewell: [],
  stats: { bestDays: 0, bought: 0, rarest: 0 }, flags: {},
  settings: { sfx: 0.8, music: 0.35, tilt: true, tiltSens: 1, mic: null, micSens: 1, fx: true, haptics: true, lowpower: false },
});

export class Game {
  constructor(profile, { rnd = secureRandom, persist = save } = {}) { this.p = profile; this.rnd = rnd; this.persist = persist; }
  /** el hogar en curso: jaula, objetos y habitantes. null cuando no vive nadie */
  get home() { return this.p.home; }
  get hams() { return this.p.home?.hams || []; }
  /** hámster elegido: el que muestran la ficha y los indicadores */
  get run() { const L = this.hams; return L.find((h) => h.uid === this.p.sel) || L[0] || null; }
  select(uid) { if (this.hams.some((h) => h.uid === uid)) this.p.sel = uid; return this.run; }
  ham(uid) { return this.hams.find((h) => h.uid === uid) || null; }
  get cage() { return cageOf(this.home); }
  get slots() { return this.home ? this.cage.cap - this.hams.length : 1; }
  now() { return clock.now(); }
  save() { this.p.lastSeen = Math.max(this.p.lastSeen || 0, this.now()); return this.persist(this.p); }

  // ---------- transacciones: cada id se cobra una sola vez ----------
  once(id, fn) { if (this.p.done[id]) return false; this.p.done[id] = this.now(); const ks = Object.keys(this.p.done); if (ks.length > 900) for (const k of ks.sort((a, b) => this.p.done[a] - this.p.done[b]).slice(0, 300)) delete this.p.done[k]; fn(); return true; }

  // ---------- sorteo ----------
  lockLeft() { const d = this.p.draw; return d ? Math.max(0, d.at + CFG.lockMs - this.now()) : 0; }
  get lockedSkin() { return this.lockLeft() > 0 ? this.p.draw.skin : null; }
  /** Sortea y guarda ANTES de mostrar nada: recargar la página no cambia el resultado */
  roll(exclude = null) { const skin = this.pickSkin(exclude); this.p.draw = { id: uid('draw'), skin, at: this.now(), used: false }; this.save(); return skin; }
  pickSkin(exclude = null) {
    const total = exclude ? TOTAL_W - SKIN[exclude].w : TOTAL_W; let k = this.rnd() * total, got = null;
    for (const s of SKINS) { if (s.id === exclude) continue; k -= s.w; if (k < 0) { got = s; break; } } got ||= SKINS[0].id === exclude ? SKINS[1] : SKINS[0]; return got.id;
  }
  /** mode: 'draw' (sorteo libre), 'same' (bloqueada gratis), 'ad' (sorteo alternativo tras un anuncio), 'extra' (otro habitante tras un anuncio) */
  beginAdoption(mode) {
    let skin; if (mode === 'extra') { if (!this.home || this.slots <= 0 || !this.p.adAdopt) return null; this.p.adAdopt = null; skin = this.pickSkin(); }
    else {
      if (this.home) return null; const locked = this.lockedSkin; if (mode === 'ad') { if (!locked) mode = 'draw'; else { const t = this.p.adReroll; if (!t) return null; this.p.adReroll = null; skin = this.roll(locked); } }
      if (mode === 'same') { if (!locked) mode = 'draw'; else skin = locked; } if (mode === 'draw') skin = locked || this.roll();
    }
    this.p.adopting = { skin, traits: makeTraits(this.rnd), sizeVar: +(0.94 + this.rnd() * 0.12).toFixed(3), uid: uid('pet'), isNew: !this.p.skins[skin], extra: mode === 'extra' }; this.save(); return this.p.adopting;
  }
  /** vuelve el mismo ejemplar, desde el día cero, a una partida nueva o a un hueco libre de la jaula */
  adoptRecovered(petUid) {
    const pet = this.p.pets[petUid]; if (this.slots <= 0 || !pet || !this.recoveryReady(pet)) return null;
    this.p.adopting = { skin: pet.skin, traits: pet.traits, sizeVar: pet.sizeVar || 1, uid: uid('pet'), name: pet.name, from: petUid, isNew: false, extra: !!this.home }; this.save(); return this.p.adopting;
  }
  finishAdoption(name) {
    const a = this.p.adopting; if (!a || this.slots <= 0) return null; const now = this.now(); name = (name || '').trim().slice(0, 18) || 'Mofletes'; if (this.hams.some((h) => h.uid === a.uid)) return null;
    if (a.from) { const old = this.p.pets[a.from]; old.recov.usedAt = now; old.recov.done = 0; old.recov.uses = (old.recov.uses || 0) + 1; this.p.stats.recovered = (this.p.stats.recovered || 0) + 1; }
    const s = (this.p.skins[a.skin] ||= { n: 0, first: now, best: 0 }); s.n++; this.p.stats.rarest = Math.max(this.p.stats.rarest || 0, RARITIES[SKIN[a.skin].rarity].order);
    this.p.pets[a.uid] = { uid: a.uid, skin: a.skin, name, traits: a.traits, sizeVar: a.sizeVar, born: now, died: null, from: a.from || null, stats: {} };
    const first = !this.p.stats.adopted; this.p.stats.adopted = (this.p.stats.adopted || 0) + 1; if (!this.home) { this.p.home = newHome(now); this.p.farewell = []; if (!this.p.flags.tutDone) for (const it of this.p.home.items) if (it.fill) it.fill = 22; } const h = newHam(a, name, now); this.home.hams.push(h); this.p.sel = h.uid; this.p.adopting = null; this.p.stats.most = Math.max(this.p.stats.most || 0, this.hams.length);
    if (first && !this.p.stats.deaths) { const D = CFG.debut; if (this.rnd() < D.chance) h.debut = Math.round(D.from + this.rnd() * (D.to - D.from)); }
    this.checkAch(); this.save(); emit('adopted', h); return h;
  }
  /** compra una jaula mayor: los objetos se reparten por el sitio nuevo, y nadie pierde nada */
  canCage(lv) { const c = CAGES[lv]; if (!this.home || !c) return 'no'; if (lv <= this.home.lv) return 'tienes'; return this.p.coins < c.price ? 'caro' : true; }
  buyCage(lv) { if (this.canCage(lv) !== true) return null; const H = this.home, a = this.cage.W, c = CAGES[lv], k = c.W / a; this.p.coins -= c.price; H.lv = lv; for (const it of H.items) { if (it.x != null) it.x = Math.round(it.x * k); if (ITEM[it.id].mount === 'loose') it.y = null; } for (const h of H.hams) if (h.px != null) h.px = Math.round(h.px * k); H.sub = null; H.crumbs = []; H.moved = true; this.p.stats.cages = Math.max(this.p.stats.cages || 0, lv); this.checkAch(); this.save(); emit('cage', c); return c; }

  // ---------- anuncios simulados (módulo de recompensas, independiente de la pantalla) ----------
  adsLeft() { const d = dayKey(this.now()); return this.p.adDay.d === d ? Math.max(0, CFG.ads.perDay - this.p.adDay.n) : CFG.ads.perDay; }
  startAd(kind, target = null) { // kind: coins | reroll | recover | adopt
    if (!(this.adsLeft() > 0)) return null; if (kind === 'reroll' && (this.home || !this.lockedSkin)) return null; if (kind === 'recover') { const pet = this.p.pets[target]; if (!pet?.died || this.recoveryReady(pet)) return null; } if (kind === 'adopt' && (!this.home || this.slots <= 0)) return null;
    this.p.ad = { id: uid('ad'), kind, target, at: this.now() }; this.save(); return this.p.ad;
  }
  /** Entrega la recompensa solo si el anuncio se vio entero, y una única vez. Todos pagan lo mismo además de su función */
  completeAd(id, watchedMs) {
    const ad = this.p.ad; if (!ad || ad.id !== id || !(watchedMs >= CFG.adMs - 60)) return null; let res = null;
    this.once(id, () => {
      const d = dayKey(this.now()); if (this.p.adDay.d !== d) this.p.adDay = { d, n: 0 }; this.p.adDay.n++; this.p.coins += CFG.ads.coins; res = { kind: ad.kind, coins: CFG.ads.coins };
      if (ad.kind === 'reroll') this.p.adReroll = { at: this.now(), id }; if (ad.kind === 'adopt') this.p.adAdopt = { at: this.now(), id };
      if (ad.kind === 'recover') { const pet = this.p.pets[ad.target]; pet.recov.done = Math.min(this.recoveryNeed(pet), pet.recov.done + 1); pet.recov.total = (pet.recov.total || 0) + 1; Object.assign(res, { done: pet.recov.done, need: this.recoveryNeed(pet), pet }); }
      this.p.stats.ads = (this.p.stats.ads || 0) + 1;
    });
    this.p.ad = null; this.save(); return res;
  }
  cancelAd(id) { if (this.p.ad?.id === id) { this.p.ad = null; this.save(); } }

  // ---------- recuperación ----------
  recoveryNeed(pet) { const R = CFG.recovery; return clamp(Math.ceil(Math.max(R.min, Math.floor(pet.days || 0) * R.perDay)), R.min, R.max); }
  recoveryReady(pet) { return !!pet?.died && pet.recov.done >= this.recoveryNeed(pet); }
  history() { return Object.values(this.p.pets).filter((x) => x.died).sort((a, b) => b.died - a.died); }

  // ---------- tienda ----------
  owned(id) { return this.home ? this.home.items.filter((i) => i.id === id).length : 0; }
  maxOf(id) { const d = ITEM[id], n = this.home ? this.cage.cap : 1; if (d.max) return d.max; if (d.mount === 'apply' || d.uniq === 'robot' || d.uniq === 'shelf') return 1; if (d.cat === 'comedero' || d.cat === 'bebedero' || d.cat === 'rueda' || d.cat === 'refugio') return Math.min(2, n); return d.mount === 'loose' ? d.stack || 2 : n > 2 ? 2 : 1; }
  /** cuántos recipientes del mismo tipo puede haber puestos a la vez: más habitantes, más comederos */
  uniqMax(key) { const n = this.home ? this.cage.cap : 1; return key === 'bowl' || key === 'bottle' ? (n >= 4 ? 3 : n >= 2 ? 2 : 1) : 1; }
  canBuy(id) { const d = ITEM[id]; if (!this.home || !d) return 'no'; if (d.mount !== 'snack' && this.owned(id) >= this.maxOf(id)) return 'tienes'; if (this.p.coins < d.price) return 'caro'; return true; }
  buy(id) {
    if (this.canBuy(id) !== true) return null; const d = ITEM[id]; this.p.coins -= d.price; const run = this.home; let inst = null;
    if (d.mount === 'snack') run.snacks[id] = (run.snacks[id] || 0) + 1;
    else { inst = { uid: uid('it'), id, on: false, x: null, z: d.z, y: d.y ?? null, a: 0 }; if (d.cat === 'comedero' || d.cat === 'bebedero') inst.fill = 0; run.items.push(inst); this.p.stats.bought = (this.p.stats.bought || 0) + 1; if (d.fx.autofood) run.reserve.food = d.fx.autofood; if (d.fx.autowater) run.reserve.water = d.fx.autowater; }
    this.checkAch(); this.save(); return inst || { id };
  }
  /** Activa un objeto; si ya hay tantos como caben con esa función, sustituye al más parecido (que vuelve al inventario) */
  place(uidv, x) {
    const H = this.home, it = H.items.find((i) => i.uid === uidv); if (!it) return null; const d = ITEM[it.id], keyOf = (e) => e.uniq || (e.slot ? 'slot:' + e.slot : null), key = keyOf(d);
    if (key) { const L = H.items.filter((o) => o !== it && o.on && keyOf(ITEM[o.id]) === key), max = this.uniqMax(key); if (L.length >= max) { const o = L.sort((a, b) => ITEM[a.id].price - ITEM[b.id].price)[0]; o.on = false; if (x == null) x = o.x; if (o.fill && it.fill !== undefined) { it.fill = Math.max(it.fill || 0, o.fill); o.fill = 0; } } }
    it.on = true; if (x != null) it.x = x; if (it.fill !== undefined) it.fill = Math.min(it.fill, capOf(it, cageFx(H))); this.save(); return it;
  }
  stow(uidv) { const it = this.home.items.find((i) => i.uid === uidv); if (it && !ITEM[it.id].slot) { it.on = false; this.save(); } return it; }

  // ---------- cuidados ----------
  /** Rellena un recipiente (o el más vacío). La comida cae de verdad: `pour` recibe la cantidad y la jaula la vierte grano a grano */
  need(cat) { const fx = cageFx(this.home), L = cat === 'comedero' ? fx.bowls : fx.bottles; return L.map((it) => [it, capOf(it, fx) - (it.fill || 0), capOf(it, fx)]).sort((a, b) => b[1] / b[2] - a[1] / a[2]); }
  refillFood(it = null, pour = null) { const q = this.need('comedero').find((n) => !it || n[0] === it); if (!q) return 0; const a = Math.max(0, q[1]); if (pour) { if (a > 0) pour(q[0], a, q[2]); } else q[0].fill = q[2]; if (a > 5) { this.p.stats.feeds = (this.p.stats.feeds || 0) + 1; for (const h of this.hams) this.trust(h, 0.6); } for (const i of this.home.items) if (ITEM[i.id].fx.autofood) this.home.reserve.food = ITEM[i.id].fx.autofood; this.checkAch(); return a; }
  refillWater(it = null) { const q = this.need('bebedero').find((n) => !it || n[0] === it); if (!q) return 0; const a = Math.max(0, q[1]); q[0].fill = q[2]; if (a > 5) for (const h of this.hams) this.trust(h, 0.4); for (const i of this.home.items) if (ITEM[i.id].fx.autowater) this.home.reserve.water = ITEM[i.id].fx.autowater; return a; }
  trust(h, v) { const n = h.needs, T = h.traits; n.trust = clamp(n.trust + v * (0.6 + T.trusting * 0.8), 0, 100); this.p.stats.bestTrust = Math.max(this.p.stats.bestTrust || 0, Math.floor(n.trust)); }

  // ---------- tiempo ----------
  /** Recompensa de cada periodo de 24 h, identificada por mascota y día: no puede cobrarse dos veces */
  onDay(run, ts) {
    const r = rewardFor(run.acc, this.hams.length); run.acc = {};
    this.once(`day:${run.uid}:${run.day}`, () => { this.p.coins += r.coins; this.p.rewards.push({ id: `${run.uid}:${run.day}`, uid: run.uid, day: run.day, name: run.name, ts, ...r }); if (this.p.rewards.length > 60) this.p.rewards.shift(); this.p.stats.days = (this.p.stats.days || 0) + 1; run.earned = (run.earned || 0) + r.coins; });
    this.p.stats.bestDays = Math.max(this.p.stats.bestDays, run.day); const s = this.p.skins[run.skin]; if (s) s.best = Math.max(s.best || 0, run.day); this.checkAch(); emit('day', { ...r, day: run.day, name: run.name, uid: run.uid, skin: run.skin });
  }
  worldCtx(run, at, extra = {}) { return { run, items: this.home.items, hams: this.hams.length, lv: this.home.lv, at, asleep: !!run.macro?.asleep, act: null, shake: false, noise: false, ...extra }; }
  /** Elige un final coherente con lo que está pasando */
  pickFinal(ctx, force = null) {
    if (force) return FINAL[force]; const run = ctx.run; const seen = this.p.seen; const cause = run.cause; let tot = 0; for (const c of NEGLECT) tot += cause[c] || 0;
    const w = (f) => (check(f.cond, ctx) ? [0, 10, 3, 0.7][f.r] * (seen[f.id] ? 0.45 : 1) : 0);
    // si había problemas de cuidado, el motivo es ese problema
    if (tot > 1.5) { const c = weighted(NEGLECT, (k) => cause[k] || 0, this.rnd); const f = weighted(FINALS.filter((x) => x.cat === c), w, this.rnd); if (f) return f; }
    const mult = { objeto: 2.4, personal: 1.3, noche: 1.2, sueno: 1.4, movimiento: 14, ruido: 8, destino: 1.3, clima: 1.2, cotidiano: 0.8, cosmico: 0.6 };
    // cuanto más tenga que ver con lo que hace ahora mismo o con lo que hay en la jaula, más probable
    const near = (f) => (ctx.act && f.cond?.includes('act:' + ctx.act) ? 5 : 1) * (ctx.near && f.cond?.includes('i:' + ctx.near) ? 6 : 1);
    return weighted(FINALS.filter((x) => !NEGLECT.includes(x.cat)), (f) => w(f) * (mult[f.cat] || 1) * near(f), this.rnd) || FINAL.q_cookie;
  }
  /** Se despide un hámster. Se guarda una única vez y antes de cualquier animación. Si era el último, el hogar se cierra y se pierden sus mejoras */
  die(run, final, at, absent = false) {
    if (!run || !this.ham(run.uid)) return null; const pet = this.p.pets[run.uid], lived = at - run.born, days = Math.floor(lived / DAY), H = this.home; const isNew = !this.p.seen[final.id]; const a = (this.p.seen[final.id] ||= { n: 0, first: at }); a.n++;
    Object.assign(pet, { died: at, days, lived, final: final.id, stats: { ...run.st }, earned: run.earned || 0, needs: { ...run.needs }, recov: { done: 0, total: 0, uses: 0 } });
    const rec = days >= (this.p.stats.bestDays || 0); this.p.stats.bestDays = Math.max(this.p.stats.bestDays, days); this.p.stats.deaths = (this.p.stats.deaths || 0) + 1; const s = this.p.skins[run.skin]; if (s) s.best = Math.max(s.best || 0, days); H.hams = H.hams.filter((h) => h !== run); for (const o of H.hams) { o.needs.joy = clamp(o.needs.joy - 6, 0, 100); delete o.fam['pal:' + run.uid]; }
    const last = !H.hams.length, f = { pet: run.uid, final: final.id, at, absent, isNew, record: rec && days > 0, coins: this.p.coins, last, items: H.items.filter((i) => i.on).map((i) => i.id), lv: H.lv, left: H.hams.map((h) => h.name) }; (this.p.farewell ||= []).push(f); if (last) this.p.home = null; if (this.p.sel === run.uid) this.p.sel = H.hams[0]?.uid || null; this.checkAch(); this.save(); emit('died', f); return f;
  }
  /** riesgo por día de percance fatal: bajo con buenos cuidados, más alto si se descuidan o si está haciendo el cafre */
  hazard(run, strainRate, o = {}) { const R = CFG.risk, w = wellbeing(run.needs), care = 2.4 - 1.9 * clamp((w - 0.35) / 0.55), act = R.act[o.act] || 1; return strainRate + (R.base + (o.live ? R.live : 0)) * care * act; }
  /** Tirada de riesgo para un intervalo; devuelve el final o null */
  risk(ratePerDay, dtDays, ctx, extra = 0) { if (ctx.at - ctx.run.born < CFG.risk.graceMs || this.p.flags.immortal) return null; const pr = 1 - Math.exp(-(ratePerDay + extra) * dtDays); return this.rnd() < pr ? this.pickFinal(ctx) : null; }
  /** Calcula lo ocurrido con la aplicación cerrada, para todos los habitantes a la vez */
  catchUp() {
    const H = this.home; if (!H) return null; const now = this.now(), from = H.lastSim; if (now - from < 90e3) return null;
    const before = { coins: this.p.coins, food: cageFx(H).food, water: cageFx(H).water, hams: Object.fromEntries(H.hams.map((h) => [h.uid, { name: h.name, skin: h.skin, day: h.day, needs: { ...h.needs } }])) }, evs = [], dead = [];
    const res = simulateAbsence(H, from, now, this.rnd, {
      onDay: (h, t) => this.onDay(h, t),
      onRisk: (h, rate, dtd, t) => { const fin = this.risk(this.hazard(h, rate), dtd, this.worldCtx(h, new Date(t))); if (!fin) return false; const f = this.die(h, fin, t, true); if (f) dead.push(f); return true; },
      onHappening: (h, t) => { if (evs.length < 6) { const e = weighted(HAPPENINGS, (x) => (check(x.cond, this.worldCtx(h, new Date(t))) ? x.w * (this.p.seen[x.id] ? 1 : 1.5) : 0), this.rnd); if (e && !evs.some((q) => q.id === e.id)) evs.push({ id: e.id, t, uid: h.uid, name: h.name }); } },
    });
    for (const h of H.hams) { const L = res.log[h.uid]; h.st.sleepMs = (h.st.sleepMs || 0) + L.slept; const m = (L.run / HOUR) * 900; h.st.wheelM = (h.st.wheelM || 0) + m; this.p.stats.wheelM = (this.p.stats.wheelM || 0) + m; }
    for (const e of evs) { const a = (this.p.seen[e.id] ||= { n: 0, first: e.t }); a.n++; }
    const sum = { ms: now - from, before, log: res.log, evs, dead, gone: !this.home, coins: this.p.coins - before.coins }; this.checkAch(); this.save(); return sum;
  }
  seeHappening(id) { const isNew = !this.p.seen[id]; const a = (this.p.seen[id] ||= { n: 0, first: this.now() }); a.n++; this.checkAch(); return isNew; }
  /** canasta válida: cada tiro lleva su número y solo puede pagarse una vez */
  basket(shot) { let ok = false; this.once('tiro:' + shot, () => { this.p.coins += CFG.basket.coins; this.p.stats.baskets = (this.p.stats.baskets || 0) + 1; ok = true; }); if (ok) this.checkAch(); return ok; }

  // ---------- logros y ambientes ----------
  checkAch() {
    for (const a of ACHS) if (!this.p.ach[a.id]) { const [v, n] = a.test(this.p); if (v >= n) { this.p.ach[a.id] = this.now(); emit('ach', a); } }
    const st = { days: this.p.stats.days || 0, skins: Object.keys(this.p.skins).length, seen: Object.keys(this.p.seen).length };
    for (const t of THEMES) if (!this.p.themes.includes(t.id) && (!t.need || st[t.need.stat] >= t.need.n)) { this.p.themes.push(t.id); emit('theme', t); }
  }
  well(h = this.run) { return h ? wellbeing(h.needs) : 0; }
  tags(t = this.run.traits, n = 3) { return tagsOf(t, n); }
}
export const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
export function newHam(a, name, now) {
  const T = a.traits; return { uid: a.uid, skin: a.skin, name, traits: T, sizeVar: a.sizeVar, born: now, lastSim: now, day: 0, needs: { food: 72, water: 74, joy: 62, energy: 78, clean: 100, comfort: 55, calm: 58, health: 100, trust: Math.round(14 + T.trusting * 22 + T.social * 8) }, strain: 0, cause: {}, acc: {}, fam: {}, mem: [], st: {}, macro: { asleep: false, until: now + 25 * 60e3 }, noiseAdapt: 0 };
}
export function newHome(now) {
  const pos = { bowl_basic: 860, bottle_basic: 560, wheel_basic: 1370, house_card: 280, ball_soft: 1060 }, fill = { bowl_basic: 70, bottle_basic: 100 };
  return { lv: 0, started: now, lastSim: now, hams: [], reserve: { food: 0, water: 0 }, poop: 0, snacks: { s_seed: 6, s_carrot: 2 }, sub: null, crumbs: [], items: STARTER.map((id) => ({ uid: uid('it'), id, on: true, x: pos[id] ?? 900, y: ITEM[id].mount === 'loose' ? null : ITEM[id].y ?? null, z: ITEM[id].z, a: 0, ...(fill[id] ? { fill: fill[id] } : {}) })) };
}
export { severities };
