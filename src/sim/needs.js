// Simulación de necesidades. Función pura sobre `run`: sirve igual en vivo y para calcular ausencias.
import { clamp, lerp, weighted } from '../core/math.js';
import { CFG, H, DAY } from '../data/config.js';
import { ITEM } from '../data/items.js';
import { activity, hourOf } from './daynight.js';

/** Efectos agregados de los objetos colocados. `h` es el hámster que los disfruta (lo muy visto divierte menos) */
export function cageFx(home, h = null) {
  const f = { foodMul: 1, waterMul: 1, foodCap: 0, waterCap: 0, food: 0, water: 0, fun: 0, comfort: 0, calm: 0, joy: 0, rest: 0.8, quiet: 0, fresh: 0, run: 0, dig: 0, light: 0, health: 0, clean: 0, autofood: 0, autowater: 0, bath: false, broom: false, kinds: 0, bowls: [], bottles: [] };
  const kinds = new Set(); let fun = 0;
  for (const it of home.items) {
    if (!it.on) continue; const d = ITEM[it.id]; if (!d) continue; const x = d.fx;
    if (d.cat === 'comedero') f.bowls.push(it); if (d.cat === 'bebedero') f.bottles.push(it); if (x.foodMul) f.foodMul += x.foodMul; if (x.waterMul) f.waterMul += x.waterMul;
    if (x.fun || (d.mount === 'loose' && d.cat !== 'comedero')) { const nov = 1 - clamp((h?.fam?.[it.uid] || 0) / 100) * 0.55; fun += (x.fun || 1) * nov * (kinds.has(d.id) ? 0.3 : 1); kinds.add(d.id); }
    if (x.run) f.run = Math.max(f.run, x.run); f.comfort += x.comfort || 0; f.calm += x.calm || 0; f.joy += x.joy || 0; f.quiet = Math.max(f.quiet, x.quiet || 0); f.fresh += x.fresh || 0; f.dig += x.dig || 0; f.light += x.light || 0; f.health += x.health || 0;
    if (x.rest) f.rest = Math.max(f.rest, x.rest); if (x.autoclean) f.clean = 1; if (x.autofood) f.autofood = x.autofood; if (x.autowater) f.autowater = x.autowater; if (x.hygiene) f.bath = true; if (x.broom) f.broom = true;
  }
  for (const it of f.bowls) { f.foodCap += capOf(it, f); f.food += it.fill || 0; } for (const it of f.bottles) { f.waterCap += capOf(it, f); f.water += it.fill || 0; }
  if ((home.hams?.length || 1) > 1) fun += Math.min(2, home.hams.length * 0.6); // tener compañía entretiene
  f.kinds = kinds.size + (f.run ? 1 : 0); f.fun = fun + f.run * 1.4; return f;
}
/** lo que admite un comedero o bebedero concreto, con las mejoras puestas */
export const capOf = (it, fx) => { const d = ITEM[it.id]; return d.cat === 'comedero' ? d.fx.food * (fx?.foodMul || 1) : d.fx.water * (fx?.waterMul || 1); };
export const wellbeing = (n) => clamp((n.food * 0.2 + n.water * 0.2 + n.joy * 0.17 + n.energy * 0.1 + n.clean * 0.09 + n.comfort * 0.07 + n.calm * 0.07 + n.health * 0.1) / 100);

/** Avanza las necesidades `dt` ms con la actividad `act` (sleep, wheel, eat, drink, dig, play, rest, groom, walk) */
export function stepNeeds(run, dt, act, fx, hour) {
  const n = run.needs, h = dt / H, T = run.traits, R = CFG.need; const asleep = act === 'sleep';
  const eff = act === 'wheel' ? 2 : act === 'dig' ? 1.5 : asleep ? 0.6 : 1;
  n.food = clamp(n.food - R.food * eff * (0.9 + T.greedy * 0.2) * h, 0, 100); n.water = clamp(n.water - R.water * eff * h, 0, 100);
  n.energy = clamp(n.energy + (asleep ? R.sleep * fx.rest : act === 'rest' ? 1.5 : -R.awake * (act === 'wheel' ? 2.6 : act === 'dig' ? 1.8 : 1) * (1.2 - T.energy * 0.4)) * h, 0, 100);
  n.clean = clamp(n.clean - R.clean * (1 - Math.min(0.75, fx.fresh * 0.6)) * h + (fx.clean ? 3 * h : 0), 0, 100);
  // puntos de equilibrio: el entorno tira de cada valor hacia un nivel natural
  const bored = 26 + 44 * (1 - Math.exp(-fx.fun / 4.2)) + Math.min(14, fx.kinds * 2) + fx.joy * 60 + (T.play - 0.5) * 6 - (n.food < 25 ? 22 : 0) - (n.water < 25 ? 22 : 0) - (n.clean < 25 ? 12 : 0);
  n.joy += (clamp(bored, 2, 96) - n.joy) * (1 - Math.exp(-h / 7));
  const comf = 44 + fx.comfort * 40 + fx.light * 3 + (n.clean - 50) * 0.35; n.comfort += (clamp(comf, 2, 100) - n.comfort) * (1 - Math.exp(-h / 5));
  const calm = 62 + fx.calm * 32 + fx.quiet * 14 + (T.brave - 0.5) * 14 - (n.food < 20 ? 20 : 0) - (n.water < 20 ? 22 : 0) - (n.clean < 20 ? 12 : 0) + (n.trust - 50) * 0.12; n.calm += (clamp(calm, 2, 100) - n.calm) * (1 - Math.exp(-h / 1.6));
  const worst = Math.min(n.food, n.water, n.energy + 12, n.clean + 14, n.joy + 10, n.calm + 12);
  n.health = clamp(n.health + (worst > 32 ? 1.6 + fx.health * 4 : worst > 14 ? 0.1 : -2.4 * (1 - worst / 14)) * h, 0, 100);
  n.trust = clamp(n.trust + (n.trust > 40 ? -0.05 : 0.02) * h * (1.4 - T.trusting), 0, 100);
}
/** Comer y beber sin animación (ausencias): reparte lo que haya entre los recipientes. Devuelve lo consumido */
export function eatFrom(home, h, want) { let left = want / CFG.need.foodGain, got = 0; for (const it of home.items) { if (!it.on || ITEM[it.id].cat !== 'comedero' || !(it.fill > 0)) continue; const g = Math.min(left, it.fill); it.fill -= g; left -= g; got += g; if (left <= 0) break; } h.needs.food = clamp(h.needs.food + got * CFG.need.foodGain, 0, 100); return got; }
export function drinkFrom(home, h, want, one = null) { let left = want / CFG.need.waterGain, got = 0; for (const it of one ? [one] : home.items) { if (!it.on || ITEM[it.id].cat !== 'bebedero' || !(it.fill > 0)) continue; const g = Math.min(left, it.fill); it.fill -= g; left -= g; got += g; if (left <= 0) break; } h.needs.water = clamp(h.needs.water + got * CFG.need.waterGain, 0, 100); return got; }

/** Gravedad instantánea por causa (0..1 aprox.) */
export function severities(run) {
  const n = run.needs; const s = (v, lim, w) => Math.pow(clamp((lim - v) / lim), 1.5) * w;
  return { hambre: s(n.food, 22, 1), sed: s(n.water, 22, 1.1), aburrimiento: s(n.joy, 24, 0.4), higiene: s(n.clean, 18, 0.45), estres: s(n.calm, 20, 0.45), cansancio: s(n.energy, 10, 0.4) };
}
/** Actualiza el desgaste y devuelve el riesgo por día en este instante */
export function stepStrain(run, dt) {
  const s = severities(run); let tot = 0; for (const k in s) { tot += s[k]; run.cause[k] = (run.cause[k] || 0) * Math.exp(-dt / (18 * H)) + s[k] * dt / H; }
  const h = dt / H; run.strain = tot > 0.02 ? run.strain + tot * h : Math.max(0, run.strain - 1.1 * h);
  const frail = 1 + (1 - run.needs.health / 100) * 0.8; return CFG.risk.base + CFG.risk.strainK * Math.pow(run.strain / CFG.risk.strainRef, CFG.risk.strainP) * frail;
}
/** Dispensador y bomba: rellenan el recipiente más vacío con su propia reserva. onPour(it, cantidad) permite verterlo de verdad cuando se está mirando */
export function autoCare(home, fx, onPour = null) {
  const R = home.reserve; if (fx.autofood && R.food > 0) for (const it of fx.bowls) { const cap = capOf(it, fx); if ((it.fill || 0) >= cap * 0.25) continue; const need = Math.min(cap * 0.8 - it.fill, R.food * 50); if (need <= 1) continue; R.food = Math.max(0, R.food - need / 50); if (onPour) onPour(it, need); else it.fill += need; }
  if (fx.autowater && R.water > 0) for (const it of fx.bottles) { const cap = capOf(it, fx); if ((it.fill || 0) >= cap * 0.25) continue; const need = Math.min(cap * 0.85 - it.fill, R.water * 40); if (need <= 0) continue; it.fill += need; R.water = Math.max(0, R.water - need / 40); }
}
/** Acumula medias ponderadas por tiempo para la recompensa diaria */
export function accumulate(run, dt) { const a = run.acc, n = run.needs; for (const k of ['food', 'water', 'joy', 'clean', 'comfort', 'calm']) a[k] = (a[k] || 0) + n[k] * dt; a.t = (a.t || 0) + dt; }
/** Pago de 24 h a partir de las medias. n: cuántos hámsteres comparten la jaula */
export function rewardFor(acc, n = 1) {
  const t = Math.max(1, acc.t || 1), v = (k) => (acc[k] || 0) / t / 100, R = CFG.reward; const care = (v('clean') + v('comfort') + v('calm')) / 3;
  const q = v('food') * R.w.food + v('water') * R.w.water + v('joy') * R.w.joy + care * R.w.care; const k = clamp((q - R.lo) / (R.hi - R.lo)); const s = k * k * (3 - 2 * k);
  const coins = Math.round((R.base + R.bonus * s) * (R.share[Math.min(R.share.length, Math.max(1, n)) - 1]));
  return { coins, q, food: v('food'), water: v('water'), joy: v('joy'), care };
}

/**
 * Simula una ausencia para todos a la vez, porque comparten comida y agua. Avanza por bloques alternando sueño y vigilia según hora, energía y rasgos.
 * hooks.onDay(h, ts) se llama en cada cumple-día de cada uno; hooks.onRisk(h, tasa, días, ts) devuelve true si ese hámster se despide.
 */
export function simulateAbsence(home, from, to, rnd, hooks = {}) {
  let t = from; const span = to - from, H0 = [...home.hams]; const log = Object.fromEntries(H0.map((h) => [h.uid, { slept: 0, run: 0, ate: 0, drank: 0, happenings: 0 }])); const base = span > 60 * DAY ? CFG.offlineStepLong : CFG.offlineStep;
  const S = new Map(H0.map((h) => [h.uid, { asleep: h.macro?.asleep ?? false, until: h.macro?.until ?? t }]));
  while (t < to && home.hams.length) {
    let dt = Math.min(base, to - t); for (const h of home.hams) { const nd = h.born + (h.day + 1) * DAY; if (nd > t && nd < t + dt) dt = nd - t; } if (dt <= 0) dt = 1; const hour = hourOf(new Date(t)); let fx0 = null; t += dt; home.lastSim = t;
    for (const h of [...home.hams]) {
      const L = log[h.uid], m = S.get(h.uid), n = h.needs, T = h.traits, act = activity(hour, T.chrono), fx = cageFx(home, h); fx0 ||= fx;
      if (t - dt >= m.until) { const p = clamp(1.12 - act * 1.05 + (50 - n.energy) / 90 + (0.5 - T.energy) * 0.25, 0.04, 0.97); m.asleep = m.asleep ? rnd() < p * 0.72 : rnd() < p; m.until = t + (m.asleep ? 30 + rnd() * 80 : 12 + rnd() * 45 * (0.5 + act)) * 60e3; }
      if (m.asleep) L.slept += dt; const mix = !m.asleep && fx.run && rnd() < 0.25 + T.run * 0.35 ? 'wheel' : !m.asleep && rnd() < T.dig * 0.3 ? 'dig' : 'walk'; if (mix === 'wheel') L.run += dt * 0.5; stepNeeds(h, dt, m.asleep ? 'sleep' : mix, fx, hour);
      // come y bebe al despertar o si la necesidad aprieta (se levanta aunque esté dormido)
      if ((!m.asleep && n.food < 78) || n.food < 38) L.ate += eatFrom(home, h, 90 - n.food); if ((!m.asleep && n.water < 80) || n.water < 40) L.drank += drinkFrom(home, h, 94 - n.water);
      if (!m.asleep && fx.bath && n.clean < 60) n.clean = clamp(n.clean + (6 * dt) / H, 0, 100); home.poop = Math.min(16, (home.poop || 0) + dt / (7 * H)); accumulate(h, dt); const rate = stepStrain(h, dt); h.lastSim = t; h.macro = { asleep: m.asleep, until: m.until };
      if (hooks.onRisk?.(h, rate, dt / DAY, t)) { L.end = t; continue; } if (t >= h.born + (h.day + 1) * DAY) { h.day++; hooks.onDay?.(h, t); } if (!m.asleep && rnd() < dt / (5 * H)) { L.happenings++; hooks.onHappening?.(h, t); }
    }
    if (fx0?.clean) home.poop = Math.max(0, home.poop - dt / (2 * H)); if (fx0 && home.hams.length) autoCare(home, cageFx(home));
  }
  return { end: t, log };
}
