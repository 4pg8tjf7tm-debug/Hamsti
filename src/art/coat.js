// Capas: todo lo que distingue a una apariencia de otra vive en el pelo, no encima de él.
import { TAU, mulberry, light, alpha } from '../core/math.js';
import { hue, star, spot } from './rig.js';

// ---------- patrones corporales en espacio unitario ----------
export function bodyPattern(ctx, sk, pat, P, rnd, t, L, R) {
  const vy = P.front * 0.55; const c = pat.c;
  const E = (u, v, a, b, r = 0) => { ctx.beginPath(); ctx.ellipse(u, v, a, b, r, 0, TAU); ctx.fill(); };
  ctx.fillStyle = c || '#000'; ctx.strokeStyle = c || '#000'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  switch (pat.t) {
    case 'band': ctx.beginPath(); ctx.moveTo(pat.x - pat.w, -1.4); ctx.quadraticCurveTo(pat.x - pat.w * 0.5, 0, pat.x - pat.w * 1.1, 1.4); ctx.lineTo(pat.x + pat.w * 0.9, 1.4); ctx.quadraticCurveTo(pat.x + pat.w * 1.3, 0, pat.x + pat.w * 0.8, -1.4); ctx.fill(); break;
    case 'dorsal': ctx.lineWidth = pat.w * 1.6; ctx.globalAlpha *= 0.85; ctx.beginPath(); ctx.moveTo(-1.2, -0.55 - vy); ctx.quadraticCurveTo(0, -1.05 - vy, 1.3, -0.72 - vy); ctx.stroke(); break;
    case 'ticking': for (let i = 0; i < pat.n; i++) { const f = rnd.fur[i]; ctx.globalAlpha = 0.45; E(f[0], -Math.abs(f[1]) * 0.9 + 0.1, 0.022, 0.055, 0.6); } break;
    case 'cap': ctx.beginPath(); ctx.ellipse(-0.1, -1.0 - vy, 1.25, 0.72, 0, 0, TAU); ctx.fill(); break;
    case 'saddle': ctx.globalAlpha *= 0.8; E(-0.2, -1.02 - vy, 1.0, 0.68); break;
    case 'patches': { const r = mulberry(pat.seed); for (let i = 0; i < pat.n; i++) { const u = r() * 2 - 1, v = r() * 1.5 - 0.95, s = (pat.big ? 0.36 : 0.26) * (0.7 + r() * 0.7); ctx.beginPath(); for (let k = 0; k <= 8; k++) { const a = (k / 8) * TAU, q = s * (0.82 + ((k * 7 + i * 3) % 5) * 0.07); const x = u + Math.cos(a) * q * 0.85, y = v + Math.sin(a) * q; k ? ctx.quadraticCurveTo(u + Math.cos(a - 0.39) * q * 0.95, v + Math.sin(a - 0.39) * q * 1.12, x, y) : ctx.moveTo(x, y); } ctx.fill(); } break; }
    case 'chips': for (let i = 0; i < pat.n; i++) { const f = rnd.fur[i + 9]; ctx.save(); ctx.translate(f[0] * 0.95, f[1] * 0.85 - 0.1); ctx.rotate(f[2] * 6); ctx.scale(R / L, 1); ctx.beginPath(); ctx.moveTo(-0.09, 0.055); ctx.quadraticCurveTo(-0.07, -0.09, 0.02, -0.08); ctx.quadraticCurveTo(0.11, -0.02, 0.08, 0.06); ctx.quadraticCurveTo(0, 0.1, -0.09, 0.055); ctx.fill(); ctx.restore(); } break;
    case 'spots': for (let i = 0; i < pat.n; i++) { const f = rnd.fur[i]; const s = 0.05 + f[2] * 0.09; E(f[0], f[1], s * R / L, s, f[3]); } break;
    case 'tiger': ctx.lineWidth = 0.1; for (let i = 0; i < 7; i++) { const u = -0.95 + i * 0.3; const len = 0.55 + ((i * 5) % 3) * 0.18; ctx.beginPath(); ctx.moveTo(u, -1.15 - vy); ctx.quadraticCurveTo(u + 0.12, -0.8 - vy, u - 0.02, -1.15 + len - vy); ctx.lineTo(u - 0.1, -1.1 - vy); ctx.closePath(); ctx.fill(); ctx.stroke(); } break;
    case 'bee': for (let i = 0; i < 3; i++) { const u = -0.78 + i * 0.56; ctx.beginPath(); ctx.moveTo(u, -1.4); ctx.quadraticCurveTo(u - 0.12, 0, u, 1.4); ctx.lineTo(u + 0.26, 1.4); ctx.quadraticCurveTo(u + 0.14, 0, u + 0.26, -1.4); ctx.fill(); } break;
    case 'wrinkles': ctx.lineWidth = 0.03; ctx.globalAlpha *= 0.7; for (let i = 0; i < 9; i++) { const f = rnd.fur[i + 3]; ctx.beginPath(); ctx.moveTo(f[0] - 0.16, f[1]); ctx.quadraticCurveTo(f[0], f[1] - 0.14, f[0] + 0.16, f[1] + 0.02); ctx.stroke(); } break;
    case 'sheen': { const g = ctx.createLinearGradient(-1, -1, 0.6, 0.6); g.addColorStop(0.2, alpha(c, 0)); g.addColorStop(0.42, alpha(c, 0.75)); g.addColorStop(0.6, alpha(c, 0)); ctx.fillStyle = g; ctx.fillRect(-1.5, -1.5, 3, 3); break; }
    case 'seeds': ctx.globalAlpha *= 0.8; for (let i = 0; i < pat.n; i++) { const f = rnd.fur[i]; ctx.save(); ctx.translate(f[0], f[1]); ctx.scale(R / L, 1); ctx.rotate(0.3 * f[2]); ctx.fillStyle = alpha('#8f1426', 0.35); E(0.012, 0.018, 0.042, 0.062); ctx.fillStyle = c; E(0, 0, 0.032, 0.052); ctx.restore(); } break;
    case 'drip': ctx.beginPath(); ctx.moveTo(-1.5, -1.5); ctx.lineTo(1.5, -1.5); ctx.lineTo(1.5, -0.5 - vy); for (let i = 0; i < 8; i++) { const u = 1.3 - i * 0.36, d = [0.1, 0.42, 0.0, 0.3, 0.12, 0.5, 0.05, 0.26][i]; ctx.quadraticCurveTo(u + 0.09, -0.52 + d - vy, u, -0.52 + d - vy); ctx.quadraticCurveTo(u - 0.1, -0.52 + d - vy, u - 0.18, -0.62 - vy); } ctx.lineTo(-1.5, -0.6); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.22)'; E(-0.2, -0.86 - vy, 0.55, 0.05, -0.05); break;
    case 'facets': ctx.lineWidth = 0.02; for (let i = 0; i < 12; i++) { const f = rnd.fur[i], g = rnd.fur[i + 20]; ctx.globalAlpha = 0.16 + f[2] * 0.3; ctx.beginPath(); ctx.moveTo(f[0], f[1]); ctx.lineTo(f[0] + g[0] * 0.42, f[1] + g[1] * 0.42); ctx.lineTo(f[0] + g[1] * 0.38, f[1] - g[0] * 0.4); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 0.7; ctx.stroke(); } break;
    case 'koi': { ctx.beginPath(); ctx.ellipse(-0.55, -0.62 - vy, 0.46, 0.42, 0.3, 0, TAU); ctx.ellipse(0.35, -0.72 - vy, 0.5, 0.36, -0.2, 0, TAU); ctx.fill(); E(-0.05, 0.05, 0.16, 0.13, 0.5); ctx.fillStyle = pat.c2; E(-0.12, -0.7 - vy, 0.16, 0.12, 0.4); E(0.62, -0.32, 0.1, 0.09); E(-0.82, -0.12, 0.1, 0.13); break; }
    case 'scales': ctx.lineWidth = 0.018; ctx.globalAlpha *= 0.55; for (let y = -5; y < 5; y++) for (let x = -7; x < 7; x++) { const u = x * 0.17 + (y % 2) * 0.085, v = y * 0.17; ctx.beginPath(); ctx.arc(u, v, 0.09, 0.2, Math.PI - 0.2); ctx.stroke(); } break;
    case 'galaxy': {
      const g = ctx.createRadialGradient(-0.2 + Math.sin(t * 0.2) * 0.15, -0.25, 0.05, 0, 0, 1.15); g.addColorStop(0, 'rgba(255,150,235,.95)'); g.addColorStop(0.28, 'rgba(150,88,255,.8)'); g.addColorStop(0.62, 'rgba(38,86,214,.5)'); g.addColorStop(1, 'rgba(20,10,70,0)'); ctx.fillStyle = g; ctx.fillRect(-1.6, -1.6, 3.2, 3.2);
      ctx.save(); ctx.globalAlpha *= 0.75; ctx.strokeStyle = '#ffd9ff'; for (let a = 0; a < 2; a++) { ctx.lineWidth = 0.05; ctx.beginPath(); for (let k = 0; k < 26; k++) { const q = k * 0.16, r = 0.05 + k * 0.022; const x = -0.15 + Math.cos(q + a * Math.PI + t * 0.25) * r, y = -0.18 + Math.sin(q + a * Math.PI + t * 0.25) * r * 0.75; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); } ctx.restore();
      for (const s of rnd.stars) { ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + s[2] * 1.8) + s[3] * 9)); const r = 0.012 + s[2] * 0.026; E(s[0], s[1], r * R / L, r); } break;
    }
    case 'lava': {
      const pulse = 0.75 + 0.25 * Math.sin(t * 2.1); ctx.lineCap = 'round';
      for (const [w, col, a] of [[0.2, '#ff4a12', 0.35], [0.1, '#ff8a1f', 0.95], [0.045, '#fff0a0', 1]]) {
        ctx.lineWidth = w; ctx.strokeStyle = col; ctx.globalAlpha = a * pulse; ctx.beginPath();
        for (const l of [[-0.9, -0.5, -0.55, -0.2, -0.62, 0.2, -0.3, 0.45], [-0.55, -0.2, -0.15, -0.35, 0.02, -0.75], [-0.15, -0.35, 0.12, 0.02, 0.05, 0.42], [0.12, 0.02, 0.5, -0.12, 0.62, -0.5], [0.5, -0.12, 0.72, 0.2, 0.62, 0.52]]) { ctx.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) ctx.lineTo(l[i], l[i + 1]); }
        ctx.stroke();
      } break;
    }
    case 'moss': for (let i = 0; i < 26; i++) { const f = rnd.fur[i]; ctx.globalAlpha = 0.6; ctx.fillStyle = i % 3 ? c : light(c, 0.35); E(f[0], -0.78 + f[1] * 0.26 - vy, 0.13, 0.12); } break;
    case 'runes': ctx.lineWidth = 0.045; ctx.globalAlpha *= 0.5 + 0.4 * Math.sin(t * 1.4); ctx.beginPath(); ctx.arc(-0.2, 0.05, 0.3, 0.4, 5.2); ctx.moveTo(-0.2, 0.05); ctx.arc(-0.2, 0.05, 0.14, 0, 4); ctx.moveTo(0.35, -0.1); ctx.quadraticCurveTo(0.55, 0.1, 0.4, 0.35); ctx.stroke(); break;
    case 'gold': { const g = ctx.createLinearGradient(-1, -1, 1, 1); g.addColorStop(0, '#fff3a6'); g.addColorStop(0.35, '#ffc12e'); g.addColorStop(0.7, '#ff9417'); g.addColorStop(1, '#f06a10'); ctx.fillStyle = g; ctx.fillRect(-1.6, -1.6, 3.2, 3.2); const k = ((t * 0.35) % 2.6) - 1.3; const s = ctx.createLinearGradient(k - 0.3, -0.3, k + 0.3, 0.3); s.addColorStop(0, 'rgba(255,255,255,0)'); s.addColorStop(0.5, 'rgba(255,255,240,.85)'); s.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = s; ctx.fillRect(-1.6, -1.6, 3.2, 3.2); break; }
    case 'royal': ctx.lineWidth = 0.05; ctx.globalAlpha *= 0.85; for (let i = 0; i < 4; i++) { const u = -0.7 + i * 0.42; ctx.beginPath(); ctx.moveTo(u, -1.05 - vy); ctx.quadraticCurveTo(u + 0.24, -0.72 - vy, u + 0.06, -0.42 - vy); ctx.quadraticCurveTo(u - 0.08, -0.32 - vy, u - 0.1, -0.5 - vy); ctx.stroke(); E(u + 0.02, -0.22 - vy, 0.035, 0.05); } break;
    case 'prism': { const g = ctx.createLinearGradient(-1, -0.9, 1, 0.9); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, hue(i * 52 + t * 26 + 180, 95, 82, 0.95)); ctx.fillStyle = g; ctx.fillRect(-1.6, -1.6, 3.2, 3.2); const w = ctx.createRadialGradient(-0.2, -0.5, 0, -0.2, -0.5, 1); w.addColorStop(0, 'rgba(255,255,255,.75)'); w.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = w; ctx.fillRect(-1.6, -1.6, 3.2, 3.2); break; }
    case 'constellation': { const q = [[-0.8, -0.35], [-0.5, -0.62], [-0.18, -0.35], [0.12, -0.6], [0.42, -0.3], [0.2, 0.05], [-0.18, -0.35]]; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 0.018; ctx.beginPath(); q.forEach((a, i) => (i ? ctx.lineTo(a[0], a[1]) : ctx.moveTo(a[0], a[1]))); ctx.stroke(); q.forEach((a, i) => { ctx.fillStyle = '#fff'; const r = 0.04 + 0.022 * Math.sin(t * 2 + i * 1.3); star(ctx, a[0], a[1], r * 1.7 * R / L, r * 1.7, 4); }); break; }
  }
}

/** Dibujo de la cara: antifaces, hocicos claros y manchas, proyectados sobre la cabeza */
export function headCoat(ctx, sk, base, mask, belly, HR, pr, t, rnd, away) {
  const S = (x, y, z, r, c, a, h) => spot(ctx, pr, HR, x, y, z, r, c, a, h); const both = (f) => { f(-1); f(1); }; const W = [-HR * 2, -HR * 2, HR * 4, HR * 4];
  for (const p of sk.pat) switch (p.t) { // el pelaje continúa del cuerpo a la cabeza
    case 'gold': { const g = ctx.createLinearGradient(-HR, -HR, HR, HR); g.addColorStop(0, '#fff0a8'); g.addColorStop(0.4, '#ffc53a'); g.addColorStop(1, '#f49a1e'); ctx.fillStyle = g; ctx.fillRect(...W); break; }
    case 'prism': { const g = ctx.createLinearGradient(-HR, -HR * 0.9, HR, HR * 0.9); for (let i = 0; i <= 5; i++) g.addColorStop(i / 5, hue(i * 46 + t * 14 + 190, 72, 86)); ctx.fillStyle = g; ctx.fillRect(...W); break; }
    case 'galaxy': { const g = ctx.createRadialGradient(-HR * 0.2, -HR * 0.4, 1, 0, 0, HR * 1.3); g.addColorStop(0, 'rgba(178,104,232,.75)'); g.addColorStop(0.5, 'rgba(72,66,190,.5)'); g.addColorStop(1, 'rgba(24,16,80,0)'); ctx.fillStyle = g; ctx.fillRect(...W); ctx.fillStyle = '#fff'; for (let i = 0; i < 14; i++) { const s = rnd.stars[i]; ctx.globalAlpha = 0.3 + 0.6 * Math.abs(Math.sin(t * (0.5 + s[2]) + s[3] * 9)); ctx.beginPath(); ctx.arc(s[0] * HR, s[1] * HR * 0.8 - HR * 0.2, 0.5 + s[2] * 0.9, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; break; }
    case 'lava': { const k = 0.6 + 0.3 * Math.sin(t * 2.1); ctx.strokeStyle = `rgba(255,120,40,${k})`; ctx.lineWidth = 1.6; ctx.beginPath(); for (const s of [-1, 1]) { const a = pr(s * 0.2, -0.86, 0.3), b = pr(s * 0.42, -0.5, 0.6), c = pr(s * 0.86, -0.1, 0.3); if (b[2] < 0) continue; ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); } ctx.stroke(); break; }
    case 'tiger': for (const x of [-0.32, 0, 0.32]) S(x, -0.72, 0.62, 0.15, p.c, 0.85, 0.35); both((s) => { S(s * 0.92, 0.05, 0.2, 0.16, p.c, 0.8, 0.3); S(s * 0.86, 0.38, 0.3, 0.14, p.c, 0.7, 0.3); }); break;
    case 'patches': { const r = mulberry(p.seed + 5); both((s) => { if (r() < 0.75) S(s * 0.55, -0.42, 0.5, 0.42 + r() * 0.16, p.c, 1, 0.75); }); break; }
    case 'spots': for (let i = 0; i < 8; i++) { const f = rnd.fur[i + 40]; S(f[0], f[1] * 0.8 - 0.15, 0.5 - Math.abs(f[0]) * 0.5, 0.09 + f[2] * 0.07, p.c, 0.95, 0.7); } break;
    case 'moss': for (let i = 0; i < 7; i++) { const f = rnd.fur[i + 12]; S(f[0] * 0.7, -0.78, 0.3 + f[1] * 0.3, 0.22, i % 2 ? p.c : light(p.c, 0.3), 0.55, 0.2); } break;
    case 'cap': S(0, -0.72, 0.35, 0.72, p.c, 0.9, 0.5); S(0, -0.6, -0.5, 0.8, p.c, 0.9, 0.5); break;
    case 'dorsal': S(0, -0.78, 0.45, 0.26, p.c, 0.65, 0.2); S(0, -0.95, 0, 0.26, p.c, 0.6, 0.2); break;
    case 'bee': S(0, -0.95, 0.05, 0.42, p.c, 0.8, 0.45); break;
    case 'facets': S(-0.3, -0.6, 0.6, 0.3, '#ffffff', 0.5, 0.2); break;
    case 'koi': S(-0.25, -0.75, 0.45, 0.5, p.c, 0.95, 0.72); break;
  }
  if (away > 0.7) return; const M = (a = 1) => { S(0, 0.45, 0.92, 0.5, mask, 0.95 * a, 0.5); both((s) => S(s * 0.48, 0.66, 0.5, 0.52, mask, 0.9 * a, 0.35)); };
  switch (sk.maskT) {
    case 'muzzle': S(0, 0.42, 1, 0.46, mask, 0.85, 0.3); break;
    case 'full': case 'widow': M(); both((s) => S(s * 0.55, 0.2, 0.66, 0.55, mask, 0.9, 0.5)); S(0, 0.05, 1, 0.45, mask, 0.9, 0.4); break;
    case 'brows': M(); both((s) => S(s * 0.46, -0.52, 0.66, 0.25, mask, 0.95, 0.4)); break;
    case 'siamese': S(0, 0.24, 1, 0.78, mask, 0.92, 0.3); both((s) => S(s * 0.55, -0.1, 0.7, 0.34, mask, 0.6, 0.2)); break;
    case 'fox': M(); both((s) => S(s * 0.66, 0.34, 0.5, 0.5, mask, 0.95, 0.6)); break;
    case 'bandit': M(); both((s) => { S(s * 0.52, -0.46, 0.66, 0.34, mask, 0.9, 0.5); S(s * 0.62, -0.08, 0.6, 0.42, sk.maskC2, 0.92, 0.55); }); S(0, 0.05, 1, 0.24, mask, 0.8, 0.4); break;
    case 'redpanda': M(); both((s) => { S(s * 0.5, -0.5, 0.62, 0.28, mask, 0.98, 0.6); S(s * 0.7, 0.24, 0.5, 0.34, mask, 0.95, 0.55); S(s * 0.52, 0.42, 0.72, 0.16, base, 0.9, 0.4); }); break;
    default: M(); both((s) => S(s * 0.84, 0.12, 0.16, 0.24, mask, 0.55, 0.2));
  }
}
