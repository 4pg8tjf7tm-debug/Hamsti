// Materiales. Cada objeto declara de qué está hecho y todas sus piezas reciben esa textura, su bisel y su brillo.
import { TAU, light, dark, mix, alpha, mulberry } from '../core/math.js';
export const INK = '#3d2114'; // tinta para detalles pequeños (ojos, costuras)
const SZ = 320, U = 200; const tex = new Map();
const wrap = (c, x, y, m, f) => { for (const ox of [-U, 0, U]) for (const oy of [-U, 0, U]) { const X = x + ox, Y = y + oy; if (X < -m || X > U + m || Y < -m || Y > U + m) continue; f(X, Y); } };
const D = (a) => `rgba(48,20,6,${a})`, L = (a) => `rgba(255,246,228,${a})`;
const MAKE = {
  wood(c, r) { c.lineCap = 'round'; for (let i = 0; i < 74; i++) { const y = r() * U, a = 0.05 + r() * 0.13, w = 0.6 + r() * 1.9, k = 1 + (r() * 2) | 0, am = 1 + r() * 3; c.strokeStyle = r() < 0.66 ? D(a) : L(a); c.lineWidth = w; for (const oy of [-U, 0, U]) { c.beginPath(); for (let x = 0; x <= U; x += 8) { const q = y + oy + Math.sin((x / U) * TAU * k + i) * am; x ? c.lineTo(x, q) : c.moveTo(x, q); } c.stroke(); } } for (let i = 0; i < 260; i++) { const x = r() * U, y = r() * U, l = 3 + r() * 9; c.strokeStyle = D(0.08 + r() * 0.12); c.lineWidth = 0.6; wrap(c, x, y, 14, (X, Y) => { c.beginPath(); c.moveTo(X, Y); c.lineTo(X + l, Y + 0.3); c.stroke(); }); } for (let i = 0; i < 2; i++) { const x = r() * U, y = r() * U; wrap(c, x, y, 20, (X, Y) => { for (let j = 0; j < 5; j++) { c.strokeStyle = D(0.2 - j * 0.03); c.lineWidth = 1; c.beginPath(); c.ellipse(X, Y, 2 + j * 3.4, 1.2 + j * 1.7, 0.1, 0, TAU); c.stroke(); } }); } },
  card(c, r) { for (let x = 0; x < U; x += 5) { c.fillStyle = D(0.045); c.fillRect(x, 0, 1.6, U); c.fillStyle = L(0.06); c.fillRect(x + 2.4, 0, 1.2, U); } for (let i = 0; i < 700; i++) { const x = r() * U, y = r() * U, l = 1.5 + r() * 5, a = r() * 3.2; c.strokeStyle = r() < 0.6 ? D(0.06 + r() * 0.12) : L(0.1 + r() * 0.16); c.lineWidth = 0.6; wrap(c, x, y, 8, (X, Y) => { c.beginPath(); c.moveTo(X, Y); c.lineTo(X + Math.cos(a) * l, Y + Math.sin(a) * l); c.stroke(); }); } },
  metal(c, r) { for (let i = 0; i < 420; i++) { c.fillStyle = r() < 0.5 ? D(0.02 + r() * 0.05) : 'rgba(255,255,255,' + (0.02 + r() * 0.08) + ')'; c.fillRect(0, r() * U, U, 0.5 + r() * 0.6); } },
  ceramic(c, r) { for (let i = 0; i < 240; i++) { const x = r() * U, y = r() * U; c.fillStyle = D(0.05 + r() * 0.14); c.beginPath(); c.arc(x, y, 0.4 + r() * 0.8, 0, TAU); c.fill(); } },
  plastic(c, r) { for (let i = 0; i < 500; i++) { c.fillStyle = r() < 0.5 ? D(0.03) : L(0.05); c.fillRect(r() * U, r() * U, 0.8, 0.8); } },
  felt(c, r) { for (let i = 0; i < 2300; i++) { const x = r() * U, y = r() * U, l = 1.5 + r() * 4.5, a = r() * 6.3; c.strokeStyle = r() < 0.5 ? D(0.04 + r() * 0.1) : L(0.06 + r() * 0.14); c.lineWidth = 0.6; wrap(c, x, y, 6, (X, Y) => { c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + Math.cos(a) * l, Y + Math.sin(a) * l, X + Math.cos(a + 0.7) * l, Y + Math.sin(a + 0.7) * l); c.stroke(); }); } },
  cloth(c) { for (let y = 0; y < U; y += 4) for (let x = 0; x < U; x += 4) { const o = ((x + y) / 4) % 2; c.fillStyle = o ? D(0.08) : L(0.1); c.fillRect(x + 0.4, y + 0.4, 3.2, 3.2); } },
  cork(c, r) { for (let i = 0; i < 900; i++) { const x = r() * U, y = r() * U, s = 0.8 + r() * r() * 5, a = r() * 3, k = r(); c.fillStyle = k < 0.5 ? D(0.06 + r() * 0.16) : k < 0.8 ? L(0.08 + r() * 0.14) : 'rgba(120,52,14,.16)'; wrap(c, x, y, 7, (X, Y) => { c.beginPath(); c.ellipse(X, Y, s, s * 0.6, a, 0, TAU); c.fill(); }); } },
  stone(c, r) { for (let i = 0; i < 1500; i++) { const x = r() * U, y = r() * U, s = 0.4 + r() * r() * 4.4; c.fillStyle = r() < 0.55 ? D(0.03 + r() * 0.09) : L(0.04 + r() * 0.12); wrap(c, x, y, 6, (X, Y) => { c.beginPath(); c.arc(X, Y, s, 0, TAU); c.fill(); }); } },
  leaf(c, r) { for (let i = 0; i < 300; i++) { c.fillStyle = r() < 0.5 ? D(0.05) : L(0.08); c.fillRect(r() * U, r() * U, 1.4, 0.7); } },
};
function pattern(ctx, kind) { let p = tex.get(kind); if (p) return p; const cv = document.createElement('canvas'); cv.width = cv.height = SZ; const c = cv.getContext('2d'); c.scale(SZ / U, SZ / U); MAKE[kind](c, mulberry(kind.length * 31 + 7)); p = ctx.createPattern(cv, 'repeat'); tex.set(kind, p); return p; }
/** superpone la textura sobre lo ya pintado dentro del recorte actual */
export function texture(ctx, kind, x, y, w, h, o = {}) { if (!MAKE[kind]) return; const p = pattern(ctx, kind); p.setTransform(new DOMMatrix().translate(o.ox || 0, o.oy || 0).rotate(o.r || 0).scale((U / SZ) * (o.s || 1))); ctx.save(); ctx.globalAlpha *= o.a ?? 1; ctx.fillStyle = p; ctx.fillRect(x, y, w, h); ctx.restore(); }
/** material del objeto que se está pintando */
export const M = { kind: null, rot: 0, tone: 0, gloss: 0.3, lite: false };
const SPEC = { wood: [0.12, 0.16], card: [0.1, 0.1], metal: [0.14, 0.7], ceramic: [0.1, 0.75], plastic: [0.14, 0.55], felt: [0.12, 0], cloth: [0.12, 0], cork: [0.08, 0.05], stone: [0.05, 0.12], leaf: [0.1, 0.25], glass: [0, 0.8] };
export const OF = {
  bowl_basic: 'ceramic', bowl_ceramic: 'ceramic', bowl_log: 'wood', bowl_royal: 'metal', bottle_basic: 'plastic', bottle_xl: 'plastic', bottle_melon: 'ceramic', fountain: 'stone',
  wheel_basic: 'wood', wheel_cork: 'cork', wheel_rainbow: 'plastic', wheel_neon: 'metal', wheel_ufo: 'metal', ball_soft: 'felt', ball_bell: 'metal', ball_beach: 'plastic', dice: 'felt', yarn: 'felt', pin: 'wood', skate: 'wood', acorn: 'wood', treatball: 'plastic',
  duck: 'plastic', chicken: 'plastic', carrotp: 'felt', avocado: 'felt', octopus: 'felt', bear: 'felt', donut: 'felt', tunnel_card: 'card', tunnel_log: 'wood', tunnel_color: 'plastic', tunnel_cheese: 'ceramic', tunnel_train: 'wood',
  house_card: 'card', house_wood: 'wood', house_mushroom: 'ceramic', house_igloo: 'ceramic', house_teapot: 'ceramic', house_castle: 'stone', house_ship: 'metal', sandbath: 'ceramic', chew: 'wood', forage: 'felt', seedbar: 'cork', puzzle: 'wood', seesaw: 'wood', hammock: 'cloth', mirror: 'metal', music: 'wood', shelf: 'wood',
  auto_feeder: 'plastic', auto_water: 'plastic', robot: 'plastic', purifier: 'plastic', thermo: 'metal', sack: 'cloth', tank: 'metal', broomkit: 'plastic', deep: 'stone', fern: 'leaf', flowers: 'leaf', rocks: 'stone', mushrooms: 'ceramic', lights: 'plastic', bunting: 'cloth', moonlamp: 'stone', picture: 'wood', clock: 'wood', gnome: 'ceramic', crystals: 'stone', cactus: 'felt',
  hoop: 'metal', ball_basket: 'cork', track: 'wood', tramp: 'plastic', punch: 'felt', swing: 'wood', chimes: 'metal', disco: 'glass', fan: 'plastic', button: 'plastic', drum: 'wood', launcher: 'plastic', lever: 'plastic', tv: 'wood', bridge: 'wood', tower: 'wood', grass: 'leaf', tunnel_arc: 'plastic', tunnel_tri: 'ceramic',
  house_pumpkin: 'ceramic', house_camper: 'metal', house_tree: 'wood', wheel_turbo: 'metal', wheel_vinyl: 'wood', bowl_boat: 'wood', bottle_cloud: 'plastic', frog: 'felt', whale: 'felt', catp: 'felt', neon: 'plastic',
};
/** ejecuta el dibujo de un objeto con su material activo */
export function withMat(id, f) { const k = M.kind, t = M.tone, g = M.gloss; M.kind = OF[id] || null; const s = SPEC[M.kind] || [0.08, 0.2]; M.tone = s[0]; M.gloss = s[1]; try { f(); } finally { M.kind = k; M.tone = t; M.gloss = g; } }
export const tone = (c) => (M.tone && typeof c === 'string' && c[0] === '#' ? mix(c, '#b08a63', M.tone) : c);
/** pieza sólida: color, textura, canto en sombra abajo a la derecha y luz arriba a la izquierda */
export function solid(ctx, p, fill, lw = 4, line) {
  ctx.lineJoin = ctx.lineCap = 'round'; const hex = typeof fill === 'string' && fill[0] === '#'; const col = tone(fill); const b = Math.min(1, lw / 4);
  if (lw) { ctx.strokeStyle = line && line !== INK ? line : hex ? alpha(dark(col, 0.62), 0.5) : 'rgba(50,24,10,.38)'; ctx.lineWidth = 1.5 * (0.6 + b * 0.4); ctx.stroke(p); }
  ctx.fillStyle = col; ctx.fill(p); if (!lw) return; ctx.save(); ctx.clip(p); if (M.kind && !M.lite && lw >= 2.8) texture(ctx, M.kind, -700, -700, 1400, 900, { r: M.rot, a: lw >= 4 ? 1 : 0.7 });
  const e = M.lite ? [[9, 0.12], [3.4, 0.16]] : [[17, 0.05], [11, 0.06], [6, 0.08], [2.6, 0.13]]; ctx.save(); ctx.translate(-1.6 * b, -2.2 * b); for (const [w, a] of e) { ctx.strokeStyle = D(a * (0.55 + 0.45 * b)); ctx.lineWidth = w * b; ctx.stroke(p); } ctx.restore();
  ctx.save(); ctx.translate(1.5 * b, 1.9 * b); for (const [w, a] of M.lite ? [[2.6, 0.3]] : [[6, 0.1], [2.2, 0.26]]) { ctx.strokeStyle = `rgba(255,250,236,${a})`; ctx.lineWidth = w * b; ctx.stroke(p); } ctx.restore(); ctx.restore();
}
/** sombreado de volumen dentro de una pieza */
export function volume(ctx, p, x, y, w, h, a = 0.22) { ctx.save(); ctx.clip(p); let g = ctx.createLinearGradient(x, y, x + w * 0.3, y + h); g.addColorStop(0, L(a * 0.95)); g.addColorStop(0.42, L(0)); g.addColorStop(0.55, D(0)); g.addColorStop(1, D(a * 1.15)); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); if (M.gloss > 0.4) { g = ctx.createLinearGradient(x, y, x + w * 0.5, y + h * 0.16); g.addColorStop(0.16, 'rgba(255,255,255,0)'); g.addColorStop(0.3, `rgba(255,255,255,${M.gloss * 0.42})`); g.addColorStop(0.44, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); } ctx.restore(); }
/** brillo suave */
export function shine(ctx, x, y, w, h, r = 0, a = 0.6) { ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.scale(w * 1.35, h * 1.35); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.45, `rgba(255,255,255,${a * 0.6})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.restore(); }
/** cilindro: reflejo vertical de luz sobre superficies curvas */
export function round(ctx, p, x, w, y, h, a = 0.3) { ctx.save(); ctx.clip(p); const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, D(a * 0.9)); g.addColorStop(0.2, L(a * 0.35)); g.addColorStop(0.34, L(a * 0.9)); g.addColorStop(0.55, L(0)); g.addColorStop(1, D(a * 1.25)); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); ctx.restore(); }
export { D as shadeInk, L as lightInk };
