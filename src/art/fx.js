// Partículas y bocadillos. Todo en coordenadas del mundo; la gravedad sigue la inclinación de la jaula.
import { TAU, clamp, rand, pick, easeOutBack, light, dark, alpha } from '../core/math.js';
import { star } from './rig.js';
import { thumb } from './props.js';
import { ITEM } from '../data/items.js';
const LN = '#5a3420';
export const heartPath = (c, s) => { c.beginPath(); c.moveTo(0, s * 0.9); c.bezierCurveTo(-s * 1.5, -s * 0.1, -s * 0.8, -s * 1.15, 0, -s * 0.4); c.bezierCurveTo(s * 0.8, -s * 1.15, s * 1.5, -s * 0.1, 0, s * 0.9); c.closePath(); };
export class Particles {
  constructor() { this.a = []; this.max = 260; this.pal = ['#f4e8d2', '#dcc7a0', '#fffaf0']; }
  add(o) { if (this.a.length >= this.max) this.a.shift(); this.a.push({ t: 0, life: 1, vx: 0, vy: 0, g: 0, r: 0, vr: 0, s: 8, z: 0.3, drag: 0, ...o }); }
  burst(kind, x, y, n = 8, o = {}) {
    const z = o.z ?? 0.3; for (let i = 0; i < n; i++) {
      const a = rand(0, TAU); switch (kind) {
        case 'dig': this.add({ k: 'shred', x: x + rand(-14, 14), y, z, vx: (o.dir || 0) * rand(60, 260) + rand(-60, 60), vy: rand(-340, -110), g: 900, r: a, vr: rand(-9, 9), s: rand(8, 17), c: pick(this.pal), life: rand(0.5, 0.95) }); break;
        case 'puff': this.add({ k: 'puff', x, y, z, vx: Math.cos(a) * rand(20, 90), vy: Math.sin(a) * rand(10, 50) - 20, s: rand(9, 20), life: rand(0.35, 0.75), c: o.c || '#e9d8b8', drag: 3.4 }); break;
        case 'hearts': this.add({ k: 'heart', x: x + rand(-40, 40), y: y + rand(-20, 10), z, vx: rand(-22, 22), vy: rand(-80, -42), s: rand(6, 11), life: rand(1, 1.7), c: pick(['#e0788a', '#ea94a0', '#d4637a']), wob: rand(0, 6) }); break;
        case 'stars': this.add({ k: 'star', x, y, z, vx: Math.cos(a) * rand(80, 260), vy: Math.sin(a) * rand(60, 220) - 60, g: 260, r: a, vr: rand(-6, 6), s: rand(4, 9), life: rand(0.5, 1), c: pick(['#f7cf6a', '#fdeab4', '#f0a45a']), drag: 1.5 }); break;
        case 'notes': this.add({ k: 'note', x: x + rand(-30, 30), y, z, vx: rand(-40, 40), vy: rand(-110, -60), s: rand(11, 16), life: rand(1, 1.7), c: pick(['#fff3da', '#f7cf8a', '#f2b0a4', '#cfe3b4']), wob: rand(0, 6), r: rand(-0.3, 0.3) }); break;
        case 'spark': this.add({ k: 'spark', x: x + rand(-46, 46), y: y + rand(-46, 46), z, vy: rand(-30, 0), s: rand(5, 12), life: rand(0.45, 0.95), c: o.c || pick(['#ffffff', '#fff1c9', '#ffe2a6']) }); break;
        case 'drops': this.add({ k: 'drop', x: x + rand(-10, 10), y, z, vx: rand(-120, 120), vy: rand(-260, -60), g: 900, s: rand(4, 8), life: rand(0.4, 0.8), c: '#7fd0f2' }); break;
        case 'crumbs': this.add({ k: 'dot', x: x + rand(-8, 8), y, z, vx: rand(-70, 70), vy: rand(-140, -20), g: 700, s: rand(2.5, 5), life: rand(0.4, 0.8), c: o.c || pick(['#e2b25a', '#c98a45', '#f0dca8']) }); break;
        case 'sneeze': this.add({ k: 'dot', x, y, z, vx: (o.dir || 1) * rand(160, 460), vy: rand(-90, 90), s: rand(3, 7), life: rand(0.3, 0.6), c: '#dff4ff', drag: 3 }); break;
        case 'z': this.add({ k: 'z', x, y, z, vx: rand(8, 22), vy: rand(-40, -28), s: rand(15, 22), life: 2.6, c: '#fff4de', wob: rand(0, 6) }); break;
        case 'conf': this.add({ k: 'conf', x: x + rand(-1, 1) * (o.w || 40), y, z, vx: rand(-240, 240), vy: rand(-520, -160), g: 520, r: a, vr: rand(-10, 10), s: rand(6, 11), life: rand(1.2, 2.4), c: pick(['#e08a7c', '#eebf62', '#8fb8c9', '#a9c08a', '#b49ac9', '#f3e2c4']), drag: 1.2 }); break;
        case 'dust': this.add({ k: 'puff', x: x + rand(-20, 20), y, z, vx: rand(-40, 40), vy: rand(-30, -4), s: rand(5, 11), life: rand(0.3, 0.65), c: o.c || this.pal[1], drag: 3.4 }); break;
      }
    }
  }
  update(dt, gx = 0, gy = 1) { const a = this.a; for (let i = a.length - 1; i >= 0; i--) { const p = a[i]; p.t += dt; if (p.t >= p.life) { a[i] = a[a.length - 1]; a.pop(); continue; } p.vx += p.g * gx * dt; p.vy += p.g * gy * dt; if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; } p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; } }
  draw(c, P) { for (const p of this.a) { const q = P(p.x, p.y, p.z); c.save(); c.translate(q[0] + (p.wob !== undefined ? Math.sin(p.t * 4 + p.wob) * 8 : 0), q[1]); drawPart(c, p); c.restore(); } }
}
export function drawPart(c, p) {
  const u = p.t / p.life, f = clamp((1 - u) * 2.4), s = p.s; c.globalAlpha *= f; if (p.r) c.rotate(p.r); c.lineJoin = 'round'; c.lineCap = 'round';
  switch (p.k) {
    case 'shred': c.strokeStyle = 'rgba(70,34,10,.32)'; c.lineWidth = 4.6; c.beginPath(); c.moveTo(-s / 2, 1.2); c.quadraticCurveTo(0, -s * 0.3 + 1.2, s / 2, 1.2); c.stroke(); c.strokeStyle = p.c; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-s / 2, 0); c.quadraticCurveTo(0, -s * 0.3, s / 2, 0); c.stroke(); break;
    case 'puff': { const r = s * (0.7 + u * 1.2); c.globalAlpha *= 0.34; const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, alpha(p.c, 0.9)); g.addColorStop(0.5, alpha(p.c, 0.4)); g.addColorStop(1, alpha(p.c, 0)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); break; }
    case 'mote': { c.globalAlpha *= clamp(p.t * 2) * (0.45 + 0.35 * Math.sin(p.t * 2 + s * 9)); const g = c.createRadialGradient(0, 0, 0, 0, 0, s * 2); g.addColorStop(0, alpha(p.c, 1)); g.addColorStop(0.3, alpha(p.c, 0.5)); g.addColorStop(1, alpha(p.c, 0)); c.fillStyle = g; c.fillRect(-s * 2, -s * 2, s * 4, s * 4); break; }
    case 'heart': { const k = clamp(p.t * 6); c.scale(k, k); heartPath(c, s); c.fillStyle = 'rgba(70,20,20,.22)'; c.save(); c.translate(0.6, 1.8); c.fill(); c.restore(); const g = c.createLinearGradient(0, -s, 0, s); g.addColorStop(0, light(p.c, 0.28)); g.addColorStop(1, dark(p.c, 0.12)); heartPath(c, s); c.fillStyle = g; c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-s * 0.42, -s * 0.32, s * 0.17, s * 0.1, -0.6, 0, TAU); c.fill(); break; }
    case 'star': c.fillStyle = p.c; star(c, 0, 0, s, s, 4, 0.32); break;
    case 'spark': { const k = Math.sin(u * Math.PI); const g = c.createRadialGradient(0, 0, 0, 0, 0, s * 0.9); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.save(); c.globalAlpha *= k * 0.6; c.fillStyle = g; c.fillRect(-s, -s, s * 2, s * 2); c.restore(); c.fillStyle = p.c; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, r = i % 2 ? s * 0.12 * k : s * k; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fill(); break; }
    case 'note': { const dr = () => { c.beginPath(); c.moveTo(s * 0.02, s * 0.36); c.lineTo(s * 0.02, -s * 0.62); c.quadraticCurveTo(s * 0.34, -s * 0.5, s * 0.4, -s * 0.08); c.stroke(); c.beginPath(); c.ellipse(-s * 0.24, s * 0.42, s * 0.28, s * 0.2, -0.4, 0, TAU); c.fill(); }; c.lineWidth = 2.6; c.save(); c.translate(0.8, 1.6); c.strokeStyle = c.fillStyle = 'rgba(60,28,12,.35)'; dr(); c.restore(); c.strokeStyle = c.fillStyle = p.c; dr(); break; }
    case 'drop': c.fillStyle = p.c; c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(-s * 0.3, -s * 0.3, s * 0.3, 0, TAU); c.fill(); break;
    case 'dot': c.fillStyle = p.c; c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill(); break;
    case 'z': c.font = `${s * (0.7 + u * 0.6)}px "Young Serif", Georgia, serif`; c.fillStyle = 'rgba(50,24,12,.35)'; c.fillText('z', 1, 2); c.fillStyle = p.c; c.fillText('z', 0, 0); break;
    case 'conf': c.fillStyle = p.c; c.scale(1, Math.cos(p.t * 9)); c.fillRect(-s / 2, -s / 3, s, s * 0.66); break;
  }
}
// ---- bocadillos ----
const ITEMB = { gnomo: 'gnome', pato: 'duck', pollo: 'chicken', cuenco: 'bowl_basic', casa: 'house_card', luna: 'moonlamp', pipa: 's_seed', hambre: 'bowl_basic', sed: 'bottle_basic', limpio: 'broomkit' };
const F2 = (c, col, y0 = -24, y1 = 24) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, light(col, 0.22)); g.addColorStop(1, dark(col, 0.14)); c.fillStyle = g; c.fill(); };
const ICON = {
  corazon: (c) => { heartPath(c, 19); F2(c, '#db6f82'); },
  idea: (c) => { c.beginPath(); c.arc(0, -6, 17, 0, TAU); F2(c, '#f0c25c'); c.beginPath(); c.roundRect(-7, 13, 14, 10, 3); F2(c, '#9a8f86', 12, 24); },
  pan: (c) => { c.beginPath(); c.roundRect(-26, -13, 52, 29, [17, 17, 7, 7]); F2(c, '#d99a4c'); c.lineWidth = 3; c.strokeStyle = 'rgba(130,72,20,.6)'; c.beginPath(); for (const x of [-12, 1, 14]) { c.moveTo(x, -7); c.lineTo(x + 5, 3); } c.stroke(); },
  burrito: (c) => { c.save(); c.rotate(-0.4); c.beginPath(); c.roundRect(-26, -12, 52, 24, 12); F2(c, '#ead09c', -12, 12); c.beginPath(); c.ellipse(25, 0, 4.500, 10, 0, 0, TAU); F2(c, '#93b56c', -10, 10); c.restore(); },
  fantasma: (c) => { c.beginPath(); c.moveTo(-17, 21); c.lineTo(-17, -4); c.arc(0, -4, 17, Math.PI, 0); c.lineTo(17, 21); c.lineTo(9, 14); c.lineTo(0, 21); c.lineTo(-9, 14); c.closePath(); c.fillStyle = '#d9d2de'; c.fill(); c.fillStyle = LN; c.beginPath(); c.arc(-6, -4, 2.800, 0, TAU); c.arc(6, -4, 2.800, 0, TAU); c.fill(); },
  mapa: (c) => { c.beginPath(); c.moveTo(-25, -15); c.lineTo(-9, -20); c.lineTo(9, -15); c.lineTo(25, -20); c.lineTo(25, 15); c.lineTo(9, 20); c.lineTo(-9, 15); c.lineTo(-25, 20); c.closePath(); F2(c, '#e9d2a0'); c.strokeStyle = '#c4584a'; c.lineWidth = 3; c.setLineDash([4, 6]); c.beginPath(); c.moveTo(-17, 9); c.quadraticCurveTo(0, -17, 15, 2); c.stroke(); c.setLineDash([]); },
};
const TXT = { mmm: 'Mmm…', pum: '¡Pum!', hola: '¡Hola!', ok: 'Ok', ups: 'Ups', guapo: 'Guapo', hip: '¡Hip!', z: 'Zzz' };
export function drawBubble(c, id, x, y, t, left) {
  const k = clamp(easeOutBack(clamp(t * 4))); c.save(); c.translate(x, y); c.scale(k, k); const txt = ICON[id] || ITEMB[id] ? null : TXT[id] || id; c.font = '650 27px "Figtree Variable", Figtree, sans-serif'; const w = txt ? Math.max(58, c.measureText(txt).width + 36) : 80, h = txt ? 50 : 74; const d = left ? -1 : 1;
  const p = new Path2D(); p.roundRect(-w / 2 + d * 26, -h - 18, w, h, h * 0.42); const dt = (x, y2, r) => { p.moveTo(x + r, y2); p.arc(x, y2, r, 0, TAU); }; dt(d * 4, -9, 6); dt(-d * 5, 3, 3.4);
  c.save(); c.globalAlpha *= 0.16; c.fillStyle = '#3a1c0c'; for (const o of [2, 5, 9]) { c.save(); c.translate(0, o); c.fill(p); c.restore(); } c.restore(); c.fillStyle = 'rgba(255,250,240,.95)'; c.fill(p); c.translate(d * 26, -h / 2 - 18);
  if (txt) { c.fillStyle = LN; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 0, 1); } else if (ICON[id]) ICON[id](c); else { c.translate(-30, -30); thumb(c, ITEM[ITEMB[id]], 60, 60, { fill: 0 }); }
  c.restore();
}
