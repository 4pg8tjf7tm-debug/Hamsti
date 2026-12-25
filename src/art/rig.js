// Anatomía del hámster. Un único esqueleto paramétrico dibuja las 50 apariencias: cuerpo de volúmenes unidos,
// cabeza en 3D (cráneo, mofletes y hocico proyectados), patas articuladas por cinemática inversa y pelo orientado.
// Las posturas son vectores de números, así que cualquier transición se interpola con naturalidad.
import { TAU, clamp, lerp, mulberry, hash, mix, light, dark, alpha, smooth } from '../core/math.js';
import { furFill } from './fur.js';
import { specialBack, specialFront, headDress } from './special.js';
import { bodyPattern, headCoat } from './coat.js';
/** escalón suave entre a y b (también si a > b) */
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const NB = 112, NH = 84; // muestras del contorno de cuerpo y cabeza
const cache = new Map();
function seeded(sk) {
  let c = cache.get(sk.id);
  if (!c) {
    const r = mulberry(hash(sk.id));
    c = { tuft: Array.from({ length: NB * 2 }, () => r()), fur: Array.from({ length: 74 }, () => { const a = r() * TAU, d = Math.sqrt(r()) * 0.96; return [Math.cos(a) * d, Math.sin(a) * d, r(), r()]; }), stars: Array.from({ length: 34 }, () => [r() * 2 - 1, r() * 2 - 1, r(), r()]) };
    cache.set(sk.id, c);
  }
  return c;
}

export const POSE0 = {
  hx: -27, hy: -44, hr: 37, bx: -2, by: -42, br: 35, cx: 23, cy: -38, cr: 28,
  hdx: 50, hdy: -51, hdr: 0, yaw: 0.6, pitch: 0, hs: 1,
  fnx: 32, fny: 0, ffx: 24, ffy: 0, bnx: -22, bny: 0, bfx: -32, bfy: 0,
  ear: 0.85, earL: 0, earR: 0, eye: 1, px: 0.3, py: 0, brow: 0, happy: 0, mouth: 0, smile: 0.3, tongue: 0, chk: 0, sniff: 0.45,
  rot: 0, sx: 1, sy: 1, lift: 0, front: 0, tail: 0, dizzy: 0, arms: 0, shake: 0, blush: 0, white: 0,
};

const add = (p, q) => { p.addPath(q); return p; };
export const ell = (x, y, rx, ry, r = 0) => { const p = new Path2D(); p.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry ?? rx), r, 0, TAU); return p; };
export const hue = (h, s = 90, l = 70, a = 1) => `hsla(${((h % 360) + 360) % 360},${s}%,${l}%,${a})`;
export function star(ctx, x, y, rx, ry, n = 5, inner = 0.42) { ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * TAU - Math.PI / 2, k = i % 2 ? inner : 1; const px = x + Math.cos(a) * rx * k, py = y + Math.sin(a) * ry * k; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); ctx.fill(); }

/** contorno convexo que envuelve varios círculos */
function hull(cs, n, ground, noise, amp) {
  const pts = [];
  for (let i = 0; i < 56; i++) { const a = (i / 56) * TAU, dx = Math.cos(a), dy = Math.sin(a); let best = -1e9, b; for (const c of cs) { const v = c[0] * dx + c[1] * dy + c[2]; if (v > best) { best = v; b = c; } } let y = b[1] + dy * b[2]; if (ground && y > ground[0]) y = lerp(y, ground[0], ground[1]); pts.push([b[0] + dx * b[2], y]); }
  let L = 0; const d = [0]; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); d.push(L); }
  const out = []; let j = 0; for (let i = 0; i < n; i++) { const t = (i / n) * L; while (d[j + 1] < t) j++; const a = pts[j % pts.length], b = pts[(j + 1) % pts.length], k = (t - d[j]) / Math.max(1e-6, d[j + 1] - d[j]); out.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k)]); }
  if (noise) { let cx = 0, cy = 0; for (const p of out) { cx += p[0]; cy += p[1]; } cx /= n; cy /= n; for (let i = 0; i < n; i++) { const p = out[i], q = (noise[i] + noise[(i + 1) % n] + noise[(i + 2) % n]) / 3 - 0.5, l = Math.hypot(p[0] - cx, p[1] - cy) || 1; p[0] += ((p[0] - cx) / l) * q * amp; p[1] += ((p[1] - cy) / l) * q * amp; } }
  return out;
}
function smoothPath(pts) { const p = new Path2D(), n = pts.length; p.moveTo((pts[0][0] + pts[n - 1][0]) / 2, (pts[0][1] + pts[n - 1][1]) / 2); for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; p.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } p.closePath(); return p; }
/** mechones finos sobre el borde, peinados hacia la cola: dan un perfil de pelo y no de línea */
function tufts(p, pts, rnd, len, back, t, o = {}) {
  const n = pts.length, step = o.step || 1; if (len < 0.6) return p;
  for (let i = 0; i < n; i += step) {
    const m = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n]; if (o.maxY !== undefined && m[1] > o.maxY) continue; if (o.skip?.(m)) continue;
    let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; const nx = ty, ny = -tx; const r = rnd[(i * 3) % rnd.length], A = len * (0.25 + r * r * 1.15), w = 1.5 + len * 0.1; const lx = back[0] + Math.sin(t * 1.3 + i * 0.7) * 0.05, ly = back[1];
    const dd = lx * nx + ly * ny; const sx = lx - nx * dd, sy = ly - ny * dd; const ex = m[0] + nx * A * 0.75 + sx * A * 1.05, ey = m[1] + ny * A * 0.75 + sy * A * 1.05;
    if (o.curl) { p.moveTo(m[0] + w * 1.5, m[1]); p.arc(m[0] + nx * A * 0.2, m[1] + ny * A * 0.2, w * 1.5 + A * 0.12, 0, TAU); continue; }
    p.moveTo(m[0] - tx * w - nx, m[1] - ty * w - ny); p.quadraticCurveTo(m[0] - tx * w * 0.3 + nx * A * 0.5, m[1] - ty * w * 0.3 + ny * A * 0.5, ex, ey); p.quadraticCurveTo(m[0] + tx * w * 0.7 + nx * A * 0.3, m[1] + ty * w * 0.7 + ny * A * 0.3, m[0] + tx * w - nx, m[1] + ty * w - ny); p.closePath();
  }
  return p;
}
/** Cinemática inversa de dos huesos iguales. `bend` (−1..1) es hacia dónde y cuánto asoma el codo o la rodilla.
 *  La longitud de los huesos no cambia: si el destino queda lejos, la pata se estira hasta su tope y no más. Cuando la mano pasa junto al
 *  hombro, el codo apunta hacia el espectador (se ve en escorzo), así que nunca gira de golpe al otro lado. */
function joint(ax, ay, bx, by, l, bend) { let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy); if (d < 0.01) { dx = 0; dy = d = 0.01; } const mx = l * 1.97; if (d > mx) { bx = ax + (dx / d) * mx; by = ay + (dy / d) * mx; dx = bx - ax; dy = by - ay; d = mx; } const h = Math.sqrt(Math.max(0, l * l - d * d / 4)) * bend * ss(1, 21, d); return [ax + dx / 2 - (dy / d) * h, ay + dy / 2 + (dx / d) * h, bx, by]; }
/** miembro con pelo: dos cápsulas que se afinan, unidas en una rodilla o codo redondos */
function limbPath(a, k, b, w0, w1, w2) {
  const p = new Path2D(), cap = (p0, r0, p1, r1) => { const dx = p1[0] - p0[0], dy = p1[1] - p0[1], d = Math.hypot(dx, dy); if (d < Math.abs(r0 - r1) + 0.01) { const [q, r] = r0 > r1 ? [p0, r0] : [p1, r1]; p.moveTo(q[0] + r, q[1]); p.arc(q[0], q[1], r, 0, TAU); return; } const t = Math.atan2(dy, dx), q = Math.acos(clamp((r0 - r1) / d, -1, 1)); p.moveTo(p0[0] + Math.cos(t + q) * r0, p0[1] + Math.sin(t + q) * r0); p.arc(p0[0], p0[1], r0, t + q, t - q + TAU); p.arc(p1[0], p1[1], r1, t - q, t + q); p.closePath(); };
  // la articulación se redondea con un punto medio para que el pelaje no marque un ángulo
  const u = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], kk = [lerp(k[0], u[0], 0.14), lerp(k[1], u[1], 0.14)]; cap(a, w0, kk, w1); cap(kk, w1, b, w2); return p;
}
/** pie o mano apoyada: la misma pieza gira de perfil (k=0) a vista de frente (k=1) sin cambiar de dibujo */
function foot(ctx, x, y, len, h, col, rot, k, flat, wf = len * 0.66) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot * (1 - k)); const p = new Path2D(); p.ellipse(len * 0.02 * (1 - k), lerp(-h * 0.5, -5, k), lerp(len * 0.5, wf * 0.62, k), lerp(h * 0.52, 5.2, k), 0, 0, TAU); const T = []; for (let i = 0; i < 4; i++) { const u = i / 3 - 0.5, v = u * 2; T.push([lerp(len * (0.5 - Math.abs(u) * 0.1), v * wf * 0.6, k), lerp(-h * 0.36 + u * h * 0.55, -1.9 - Math.abs(v) * 1.4, k), v]); }
  for (const q of T) { p.moveTo(q[0] + 1, q[1]); p.ellipse(q[0], q[1], lerp(len * 0.17, 2.2, k), lerp(h * 0.21, 2.7, k), lerp(q[2] * 0.25, q[2] * -0.35, k), 0, TAU); }
  ctx.fillStyle = col; ctx.fill(p); if (!flat) { ctx.save(); ctx.clip(p); const g = ctx.createLinearGradient(0, -h - 3, 0, 1); g.addColorStop(0, `rgba(${Math.round(lerp(255, 110, k))},${Math.round(lerp(240, 35, k))},${Math.round(lerp(230, 20, k))},.33)`); g.addColorStop(0.5, `rgba(255,240,230,${0.18 * k})`); g.addColorStop(1, 'rgba(110,30,20,.27)'); ctx.fillStyle = g; ctx.fillRect(-len, -h * 2, len * 2, h * 3); ctx.strokeStyle = 'rgba(130,45,35,.38)'; ctx.lineWidth = 0.75; ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = T[i], b = T[i + 1], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; ctx.moveTo(lerp(len * 0.27, mx * 0.8, k), lerp(my, -4.6, k)); ctx.lineTo(lerp(len * 0.6, mx, k), lerp(my, 1, k)); } ctx.stroke(); ctx.restore(); } ctx.restore();
}
/** mano levantada: palma y dedos en abanico hacia `a` */
function hand(ctx, x, y, a, s, col, flat) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(s, s); const p = new Path2D(); p.ellipse(0, 0, 4.6, 3.9, 0, 0, TAU); for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.38; p.moveTo(8, 0); p.ellipse(Math.cos(u) * 5.6, Math.sin(u) * 5, 3, 1.35, u, 0, TAU); } ctx.fillStyle = col; ctx.fill(p); if (!flat) { ctx.fillStyle = 'rgba(255,240,230,.3)'; ctx.beginPath(); ctx.ellipse(-0.6, -1.4, 3, 1.4, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(130,45,35,.35)'; ctx.lineWidth = 0.7; ctx.stroke(p); } ctx.restore();
}

// ---------- orejas: base en 0,0 hacia -y, unidad = radio de la cabeza ----------
function earPath(type, R, inner) {
  const k = inner ? 0.74 : 1, s = (x) => x * R; const [w, h, tip] = { round: [0.36, 0.62, 0.95], tall: [0.33, 0.78, 0.9], pointy: [0.36, 0.74, 0.55], bat: [0.4, 0.82, 0.45], fin: [0.4, 0.7, 0.7], leaf: [0.36, 0.76, 0.5] }[type] || [0.36, 0.62, 0.95];
  const p = new Path2D(), W = s(w) * k, H = s(h) * (inner ? 0.86 : 1), y0 = inner ? -s(0.06) : s(0.1); p.moveTo(-W * 0.62, y0); p.bezierCurveTo(-W * 1.25, -H * 0.45, -W * tip, -H, 0, -H); p.bezierCurveTo(W * tip, -H, W * 1.25, -H * 0.45, W * 0.62, y0); p.quadraticCurveTo(0, y0 + s(0.06), -W * 0.62, y0); p.closePath(); return p;
}
/** pelos sueltos que sobresalen del borde y suavizan la silueta */
function wispy(ctx, pts, rnd, len, back, col, skip) { const n = pts.length; ctx.strokeStyle = col; ctx.lineWidth = 0.5; ctx.beginPath(); for (let i = 0; i < n; i++) { const m = pts[i]; if (skip?.(m)) continue; const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1, nx = ty / l, ny = -tx / l; for (let k = 0; k < 2; k++) { const r = rnd[(i * 5 + k * 3) % rnd.length], A = len * (0.35 + r * 0.55), ox = m[0] + (tx / l) * (k - 0.5) * 2, oy = m[1] + (ty / l) * (k - 0.5) * 2; ctx.moveTo(ox - nx, oy - ny); ctx.quadraticCurveTo(ox + nx * A * 0.6, oy + ny * A * 0.6, ox + nx * A * 0.8 + back[0] * A * 0.9, oy + ny * A * 0.8 + back[1] * A * 0.9); } } ctx.stroke(); }

/** Volúmenes de la cabeza en unidades de su radio: [x, y, z, r]. z apunta hacia donde mira. */
const headVolumes = (ck, puff, muz) => [[0, 0, -0.02, 0.95], [0, -0.1, 0.36, 0.76], [-0.42 * ck - puff * 0.2, 0.34 + puff * 0.08, 0.2, 0.6 + puff * 0.2], [0.42 * ck + puff * 0.2, 0.34 + puff * 0.08, 0.2, 0.6 + puff * 0.2], [0, 0.34, 0.8, 0.37 * muz]];

/**
 * Dibuja el hámster con los pies en (0,0) mirando a la derecha.
 * o: {t, age 0..1, dirt 0..1, hold(ctx), silhouette:color, tint:{c,a}, noFx,
 *     turn: 1 de perfil .. 0 de frente o de espaldas, toward: 1 hacia el jugador, -1 hacia el fondo, m: -1 si el lienzo está reflejado}
 */
export function drawHamster(ctx, sk, pose, o = {}) {
  const P = pose, t = o.t || 0, rnd = seeded(sk), age = o.age || 0, sil = o.silhouette, m = o.m || 1;
  const turn = clamp(o.turn ?? 1), to = (o.toward ?? 1) < 0 ? -1 : 1, lat = Math.sqrt(1 - turn * turn), away = to < 0 ? 1 - turn : 0, frontish = to > 0 ? 1 - turn : 0;
  const base = age ? mix(sk.base, '#d9cfc6', age * 0.3) : sk.base, belly = sk.belly, mask = age ? mix(sk.mask, '#ffffff', age * 0.5) : sk.mask; const F = sk.fat, LEN = sk.len, fl = sk.fur, fx = o.noFx ? [] : sk.fx; const kind = sk.curl > 0.5 ? 'curl' : fl > 0.42 ? 'long' : 'short';
  ctx.save(); ctx.lineJoin = ctx.lineCap = 'round'; const shk = P.shake ? Math.sin(t * 58) * P.shake * 1.5 : 0; ctx.translate(shk, P.lift); if (P.rot) { ctx.translate(0, -42); ctx.rotate(P.rot); ctx.translate(0, 42); } ctx.scale(P.sx, P.sy);

  // ---------- esqueleto en pantalla ----------
  const dep = lat * to * 0.2; const X = (x) => x * LEN * turn, Y = (x, y) => y + x * dep; // girado, la profundidad se nota en vertical
  const front = Math.max(P.front, 0); const HX = X(P.hx), HY = Y(P.hx, P.hy), BX = X(P.bx), BY = Y(P.bx, P.by), CX = X(P.cx), CY = Y(P.cx, P.cy); const hr = P.hr * F, br = P.br * F, cr = P.cr * (0.4 + F * 0.6);
  const HR = 31 * sk.head * P.hs, HDX = X(P.hdx), HDY = Y(P.hdx * 0.7, P.hdy); const flatK = ss(-9, -2, P.lift) * ss(0.42, 0.22, Math.abs(P.rot)), ground = flatK > 0.5 ? 0 : null;
  const nk = [lerp(CX, HDX, 0.5), lerp(CY, HDY, 0.5), lerp(cr, HR * 0.84, 0.5)]; const cs = [[HX, HY, hr], [BX, BY, br], [CX, CY, cr], nk];
  const bp = hull(cs, NB, [-2, flatK], rnd.tuft, 2 + fl * 3); const hdAway = away > 0.5; const flen = fl <= 0.02 ? 0 : 3.4 + fl * 9;
  const Lx = CX - HX, Ly = CY - HY; const ba = Math.atan2(Ly, Math.max(12, Lx)), bk = Math.max(ss(0.35, 0.85, front), ss(0.6, 0.2, turn)), back = [-Math.cos(ba) * (1 - bk), lerp(-Math.sin(ba) + 0.25, 1, bk)]; const nearHead = (q) => (q[0] - HDX) ** 2 + (q[1] - HDY) ** 2 < (HR * 0.9) ** 2;
  const body = tufts(smoothPath(bp), bp, rnd.tuft, flen, back, t, { maxY: ground === null ? 1e9 : -5, skip: nearHead, curl: sk.curl > 0.5 });

  // ---------- cabeza ----------
  const A0 = clamp(P.yaw, -1.15, 1.15) * 1.22; const A = to > 0 ? A0 * turn : lerp(A0, Math.PI * (A0 < 0 ? -1 : 1), 1 - turn), B = P.pitch * 0.5; const cA = Math.cos(A), sA = Math.sin(A), cB = Math.cos(B), sB = Math.sin(B);
  const pr = (x, y, z) => { const y1 = y * cB - z * sB, z1 = y * sB + z * cB; return [(x * cA + z1 * sA) * HR, y1 * HR * 0.98, -x * sA + z1 * cA]; };
  const vols = headVolumes(sk.cheek, P.chk, sk.muz).map((v) => { const q = pr(v[0], v[1], v[2]); return [q[0], q[1], v[3] * HR]; }); const hp = hull(vols, NH, null, rnd.tuft, 0.9 + fl * 1.4);
  const earGap = (q) => [-1, 1].some((s) => { const e = pr(s * 0.6, -0.72, -0.22); return (q[0] - e[0]) ** 2 + (q[1] - e[1]) ** 2 < (HR * 0.42) ** 2; }); // junto a las orejas no asoman mechones
  const nose = pr(0, 0.17, 1.17); const noseSide = [nose[0], nose[1]]; const hback = [-sA * 0.9, 0.55]; const head = tufts(smoothPath(hp), hp, rnd.tuft.slice(9), flen * 0.62, hback, t, { skip: (q) => earGap(q) || (nose[2] > -0.3 || Math.abs(nose[0]) > HR * 0.6) && (q[0] - noseSide[0]) ** 2 + (q[1] - noseSide[1]) ** 2 < (HR * 0.62) ** 2, curl: sk.curl > 0.5 });
  const inHead = (f) => { ctx.save(); ctx.translate(HDX, HDY); ctx.rotate(P.hdr); f(); ctx.restore(); };
  const earR = HR * (0.55 + sk.ear * 0.45); const eo = earPath(sk.earT, earR), ei = earPath(sk.earT, earR, true);
  const ears = [-1, 1].map((s) => { const q = pr(s * 0.6, -0.62, -0.22), nz = -s * 0.42 * sA + 0.9 * cA, up = clamp(P.ear + (s < 0 ? P.earL || 0 : P.earR || 0), -0.2, 1.25), fold = 1 - up; const tx = pr(s * 0.86, -1.35, -0.3 - fold * 0.75); const a = Math.atan2(tx[1] - q[1], tx[0] - q[0]) + Math.PI / 2 - fold * 0.5 * Math.sign(sA || 0.01) * Math.min(1, Math.abs(sA) * 1.4) + (Math.abs(sA) < 0.5 ? s * fold * 0.45 : 0); return { s, x: q[0], y: q[1], z: q[2], nz, a, sx: Math.max(0.3, Math.abs(nz)), sy: 1 - Math.max(0, fold) * 0.3, open: nz > 0.06 }; }).sort((a, b) => a.z - b.z);
  const earAt = (e, f) => { ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.a); ctx.scale(e.sx, e.sy); f(); ctx.restore(); };

  // ---------- patas ----------
  // Hombro y cadera están fijos en el esqueleto (giran con el tronco); codos y rodillas salen de la cinemática inversa.
  // Ninguna decisión es de todo o nada: la vista (perfil ↔ frente), la altura de la mano y la capa se funden con valores continuos.
  const pawC = sk.paw, sock = sk.pat.find((q) => q.t === 'socks')?.c, legCol = sock || base; const fwd = turn * (1 - front), latE = Math.sqrt(Math.max(0, 1 - fwd * fwd)), vw = ss(0.5, 0.86, latE);
  const phi = Math.atan2(-(P.cy - P.hy), Math.max(7, P.cx - P.hx)), sp = [Math.cos(phi), -Math.sin(phi)], ve = [Math.sin(phi), Math.cos(phi)], ph2 = phi * 0.42, hs = [Math.cos(ph2), -Math.sin(ph2)], hv = [Math.sin(ph2), Math.cos(ph2)]; const lh = 15 * lat * to * (1 - front), ls = 12 * lat * to * (1 - front);
  const WH = [19 * F, 11.5, 5], WF = [11.5, 7.6, 4.2], air = ss(-5, -18, P.lift), floor = (k, r) => [k[0], lerp(k[1], Math.min(k[1], -r - 0.5), flatK)];
  const hind = (near) => { const s = near ? -1 : 1, fx0 = near ? P.bnx : P.bfx, fy0 = near ? P.bny : P.bfy; const ax = HX + (hs[0] * 4 + hv[0] * 11) * fwd + s * hr * 0.46 * latE * (to > 0 ? 1 : -1), ay = HY + hs[1] * 4 + hv[1] * 11, up = ss(5, 26, -fy0), f = [X(fx0) + s * lh, Y(fx0, fy0)]; const an = [f[0] - 6 * fwd * (1 - up * 0.6), f[1] - 6 * (1 - up)]; const fk = ss(0.45, 0.95, latE), bend = near ? lerp(-1, 0.6, fk) : lerp(-1, -0.6, fk); const j = joint(ax, ay, an[0], an[1], 16.8, bend), far = ss(-7, 5, Math.hypot(j[2] - HX, j[3] - HY) - hr); return { a: [ax, ay], k: floor([j[0], j[1]], WH[1]), b: [j[2], j[3]], up, far, lift: fy0 }; };
  const fore = (near) => { const s = near ? -1 : 1, fx0 = near ? P.fnx : P.ffx, fy0 = near ? P.fny : P.ffy; const ax = CX + (sp[0] * 3 + ve[0] * cr * 0.4) * fwd + s * cr * 0.52 * latE * (to > 0 ? 1 : -1), ay = CY + sp[1] * 3 + ve[1] * cr * 0.4, up = ss(5, 22, -fy0); const hx = X(fx0) + s * ls, hy = Y(fx0, fy0) - 4 * (1 - up); const fk = ss(0.45, 0.95, latE), bend = near ? lerp(1, 0.55, fk) : lerp(1, -0.55, fk); const j = joint(ax, ay, hx, hy, 16.6, bend); return { a: [ax, ay], k: floor([j[0], j[1] + 5 * fk], WF[1]), b: [j[2], j[3]], up, lift: fy0 }; };
  const HN = hind(true), HF = hind(false), FN = fore(true), FF = fore(false);
  if (o.probe) Object.assign(o.probe, { HN, HF, FN, FF, hip: [HX, HY, hr], chest: [CX, CY, cr], belly: [BX, BY, br], head: [HDX, HDY, HR], snout: (() => { const q = pr(0, 0.42, 1.1), c = Math.cos(P.hdr), s = Math.sin(P.hdr); return [HDX + q[0] * c - q[1] * s, HDY + q[0] * s + q[1] * c]; })() });
  const footAt = (h, near) => { const col = sil || (near >= 1 ? pawC : mix(dark(pawC, 0.16), pawC, near)), side = Math.sign(h.b[0] - HX || 1); const sh = Math.atan2(h.b[1] - h.k[1], h.b[0] - h.k[0]) - Math.PI / 2; ctx.save(); ctx.translate(h.b[0], h.b[1]); ctx.rotate(lerp(clamp(sh, -1.2, 1.4) * 0.8 * air * fwd, sh * 0.75 - 0.5 * fwd, h.up)); foot(ctx, lerp(6 * turn, side * 1.5, vw), 6.5 + vw * 1.5, 23 * Math.min(1.08, F) * lerp(0.7, 1, turn), 7.4, col, clamp(-h.lift / 16) * 0.75 * (1 - h.up), vw, !!sil, 15.5); ctx.restore(); };
  const pawAt = (h, near) => { const k = ss(0.25, 0.8, h.up), col = sil || (near >= 1 ? pawC : mix(dark(pawC, 0.16), pawC, near)), ga = ctx.globalAlpha; const fa = Math.atan2(h.b[1] - h.k[1], h.b[0] - h.k[0]) + lerp(0.25, 0.5, clamp(P.arms - 1)) * (near < 1 && latE > 0.7 ? -0.4 : 1); if (k < 1) { ctx.globalAlpha = ga * (1 - k * k * k); foot(ctx, h.b[0] + 2.5 * (1 - vw), h.b[1] + 4.5, 12.5, 6, col, clamp(-h.lift / 14) * 0.9, vw, !!sil, 11); } if (k > 0) { ctx.globalAlpha = ga * (1 - (1 - k) ** 3); hand(ctx, h.b[0], h.b[1], lerp(0.1, fa, k), lerp(0.96, 1.12, k), col, !!sil); } ctx.globalAlpha = ga; };
  const limb = (h, w, near, solid) => { const p = limbPath(h.a, h.k, h.b, w[0], w[1], w[2]); if (sil) { ctx.fillStyle = sil; ctx.fill(p); return p; } const c0 = mix(dark(base, 0.2), base, near), c1 = mix(dark(legCol, 0.2), legCol, near); const g = ctx.createLinearGradient(h.a[0], h.a[1], h.b[0] + (h.b[0] === h.a[0] ? 0.1 : 0), h.b[1]); if (!solid) { g.addColorStop(0, alpha(c0, 0)); g.addColorStop(0.18, alpha(c0, 0.12)); g.addColorStop(0.55, alpha(c1, 0.92)); } else { g.addColorStop(0, c0); g.addColorStop(0.62, c1); } g.addColorStop(1, mix(c1, belly, 0.18 * near)); ctx.fillStyle = g; ctx.fill(p); return p; };
  const shadeLimb = (p, h) => { if (sil) return; ctx.save(); ctx.clip(p); furFill(ctx, 'short', h.k[0], h.k[1], Math.atan2(h.a[1] - h.b[1], h.a[0] - h.b[0]), 0.9, [Math.min(h.a[0], h.b[0], h.k[0]) - 24, Math.min(h.a[1], h.b[1], h.k[1]) - 24, 110, 110], 0.55); ctx.restore(); };
  /** contorno blando bajo la pata para que se lea sobre el cuerpo */
  const under = (h, w, a) => { if (sil || a <= 0.01) return; const g = ctx.createLinearGradient(h.a[0], h.a[1], h.b[0] + 0.1, h.b[1]); const uc = mix(mix(base, legCol, 0.5), '#8a4a26', 0.28); g.addColorStop(0, alpha(uc, 0)); g.addColorStop(0.4, alpha(uc, 0.2 * a)); g.addColorStop(1, alpha(uc, 0.36 * a)); ctx.save(); ctx.clip(body); ctx.globalCompositeOperation = 'multiply'; /* sombra del color del pelo: en gris parecía un halo */ ctx.fillStyle = g; for (const e of [3.4, 1.8]) ctx.fill(limbPath([h.a[0] + 0.6, h.a[1] + 1.4], [h.k[0] + 0.6, h.k[1] + 1.4], [h.b[0] + 0.6, h.b[1] + 1], w[0] + e, w[1] + e, w[2] + e)); ctx.restore(); };
  const pass = (a, f) => { if (a <= 0.01) return; const g = ctx.globalAlpha; ctx.globalAlpha = g * Math.min(1, a); f(); ctx.globalAlpha = g; };

  const G = { HX, HY, HDX, HDY, HR, CX, CY, hr, cr, midx: (HX + CX) / 2, midy: (HY + CY) / 2, turn, to, pr };
  if (!sil) specialBack(ctx, sk, fx, P, t, G);
  // cola: la de un hámster es un botón; las especiales solo cambian de color y tamaño
  if (to > 0 ? turn > 0.25 : true) tail(ctx, sk, turn < 0.35 ? HX : HX - hr * 0.93, turn < 0.35 ? HY + hr * 0.25 : HY + hr * 0.34, P, t, base, sil);

  // ---------- lado lejano y pies: siempre por detrás del cuerpo ----------
  const lf = ss(0.4, 0.7, latE); footAt(HF, vw); limb(HF, WH, lf * 0.75, true); if (lf > 0) limb(HN, WH, 1, true); limb(FF, WF, ss(0.4, 0.7, latE) * (to > 0 ? 1 : 0), true); pawAt(FF, ss(0.4, 0.7, latE)); footAt(HN, 1); pawAt(FN, 1);

  const drawHead = () => {
  inHead(() => {
    const drawEar = (e) => earAt(e, () => { if (sil) { ctx.fillStyle = sil; ctx.fill(eo); return; } const ec = sk.earC || mix(base, dark(base, 0.35), 0.35); let g = ctx.createLinearGradient(0, -earR * 0.7, 0, earR * 0.1); g.addColorStop(0, sk.earTip || ec); g.addColorStop(1, mix(ec, base, 0.7)); ctx.fillStyle = g; ctx.fill(eo); if (e.open) { g = ctx.createRadialGradient(0, -earR * 0.2, 1, 0, -earR * 0.32, earR * 0.5); g.addColorStop(0, dark(sk.earIn, 0.24)); g.addColorStop(0.65, sk.earIn); g.addColorStop(1, light(sk.earIn, 0.2)); ctx.fillStyle = g; ctx.fill(ei); ctx.strokeStyle = 'rgba(255,240,225,.4)'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-earR * 0.16, -earR * 0.02); ctx.quadraticCurveTo(-earR * 0.2, -earR * 0.2, -earR * 0.13, -earR * 0.36); ctx.stroke(); } else { ctx.fillStyle = 'rgba(60,20,5,.16)'; ctx.fill(ei); } ctx.strokeStyle = 'rgba(255,245,228,.4)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(0, -earR * 0.28, earR * 0.32, earR * 0.31, 0, -2.5, -0.9); ctx.stroke(); });
    const onTop = (e) => (hdAway ? 1 : ss(0.02, 0.24, e.z)), behind = ears.filter((e) => hdAway || onTop(e) < 1), over = hdAway ? [] : ears.filter((e) => onTop(e) > 0); if (!hdAway) behind.forEach(drawEar);
    if (sil) { ctx.fillStyle = sil; ctx.fill(head); over.forEach(drawEar); if (hdAway) behind.forEach(drawEar); headDress(ctx, sk, HR, pr, t, sil, 1 - away); return; }
    const g = ctx.createLinearGradient(0, -HR, 0, HR); g.addColorStop(0, light(base, 0.1)); g.addColorStop(0.42, base); g.addColorStop(1, mix(base, belly, 0.3)); ctx.fillStyle = g; ctx.fill(head); if (fl > 0.02 && sk.curl <= 0.5) wispy(ctx, hp, rnd.tuft.slice(5), flen * 0.6, hback, alpha(light(base, 0.25), 0.5), (q) => (q[0] - noseSide[0]) ** 2 + (q[1] - noseSide[1]) ** 2 < (HR * 0.6) ** 2 || earGap(q)); ctx.save(); ctx.clip(head);
    headCoat(ctx, sk, base, mask, belly, HR, pr, t, rnd, away); if (fl > 0.02) furFill(ctx, kind === 'curl' ? 'curl' : 'short', nose[0], nose[1], Math.abs(sA) > 0.35 ? (sA > 0 ? 0.12 : Math.PI - 0.12) : Math.PI / 2 * (hdAway ? -1 : -1), 0.86, [-HR * 2, -HR * 2, HR * 4, HR * 4], 0.85);
    let q = ctx.createRadialGradient(-m * HR * 0.35, -HR * 0.62, 1, -m * HR * 0.1, -HR * 0.1, HR * (1.45 + P.chk * 0.75)); q.addColorStop(0, 'rgba(255,247,226,.34)'); q.addColorStop(0.5, 'rgba(255,240,214,.05)'); q.addColorStop(0.78, 'rgba(70,26,6,.03)'); q.addColorStop(1, 'rgba(66,24,6,.3)'); ctx.fillStyle = q; ctx.fillRect(-HR * 2, -HR * 2, HR * 4, HR * 4);
    if (sk.blushA && (P.blush || P.happy)) for (const s of [-1, 1]) spot(ctx, pr, HR, s * 0.62, 0.32, 0.62, 0.26, sk.blush, 0.3 * sk.blushA * Math.max(P.blush, P.happy * 0.7)); ctx.restore();
    for (const e of over) pass(onTop(e), () => { drawEar(e); const r = earR * 0.4; const g2 = ctx.createRadialGradient(e.x, e.y + earR * 0.12, 0, e.x, e.y + earR * 0.12, r); g2.addColorStop(0, alpha(light(base, 0.06), 0.9)); g2.addColorStop(0.5, alpha(light(base, 0.05), 0.55)); g2.addColorStop(1, alpha(base, 0)); ctx.save(); ctx.clip(head); ctx.fillStyle = g2; ctx.fillRect(e.x - r, e.y + earR * 0.12 - r, r * 2, r * 2); ctx.restore(); }); if (hdAway) behind.forEach(drawEar);
    headDress(ctx, sk, HR, pr, t, null, 1 - away); face(ctx, sk, P, pr, HR, t, nose, base, A, m);
  });
  if (o.dirt > 0.6 && !sil) inHead(() => { ctx.fillStyle = 'rgba(104,76,40,.18)'; for (let i = 0; i < 4; i++) { const f = rnd.fur[i]; ctx.beginPath(); ctx.ellipse(f[0] * HR * 0.7, f[1] * HR * 0.6, 4, 2.4, f[2], 0, TAU); ctx.fill(); } });
  };
  if (hdAway || away > 0.36) drawHead();

  // ---------- cuerpo ----------
  if (sil) { ctx.fillStyle = sil; ctx.fill(body); }
  const ang = Math.atan2(P.cy - P.hy, Math.max(8, (P.cx - P.hx) * LEN)) * fwd - (Math.PI / 2) * (1 - fwd); const rM = Math.max(hr, br), L0 = Math.hypot((P.cx - P.hx) * LEN, P.cy - P.hy) / 2 + (hr + cr) / 2, L = lerp(rM, L0, Math.max(turn, ss(0.3, 0.8, front))), R = rM;
  const box = [G.midx - 125, G.midy - 105, 250, 190];
  if (!sil) {
    const top = Math.min(HY - hr, CY - cr), g = ctx.createLinearGradient(0, top, 0, Math.max(HY + hr, -4)); g.addColorStop(0, light(base, 0.13)); g.addColorStop(0.3, base); g.addColorStop(0.75, mix(base, belly, 0.12)); g.addColorStop(1, mix(dark(base, 0.12), belly, 0.3)); ctx.fillStyle = g; ctx.fill(body); if (fl > 0.02 && sk.curl <= 0.5) wispy(ctx, bp, rnd.tuft, flen, back, alpha(light(base, 0.2), 0.5), (q) => nearHead(q) || (ground !== null && q[1] > -14)); ctx.save(); ctx.clip(body);
    ctx.save(); ctx.translate(G.midx, G.midy); ctx.rotate(ang); ctx.scale(L, R); const Q = { front: Math.max(front, frontish) };
    const over = ['tiger', 'band', 'spots', 'bee', 'chips', 'dorsal', 'ticking', 'socks']; for (const p of sk.pat) if (!over.includes(p.t)) { ctx.save(); bodyPattern(ctx, sk, p, Q, rnd, t, L, R); ctx.restore(); }
    if (away < 0.4) { const f2 = Q.front, bv = lerp(1.02, 0.02, f2), bw = lerp(1.12, 0.78, f2), bh = lerp(0.66, 0.62, f2); ctx.globalAlpha = sk.bellyA * (1 - away * 2.4); const bg = ctx.createRadialGradient(0.05, 0, bh * 0.3, 0.05, 0, 1); bg.addColorStop(0, belly); bg.addColorStop(0.55, alpha(belly, 0.95)); bg.addColorStop(1, alpha(belly, 0)); ctx.translate(lerp(0.05, -0.12, f2), bv); ctx.scale(bw, bh); ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.setTransform(ctx.getTransform()); }
    ctx.restore(); ctx.save(); ctx.translate(G.midx, G.midy); ctx.rotate(ang); ctx.scale(L, R); for (const p of sk.pat) if (over.includes(p.t) && p.t !== 'socks') { ctx.save(); bodyPattern(ctx, sk, p, Q, rnd, t, L, R); ctx.restore(); } ctx.restore();
    if (fl > 0.02) furFill(ctx, kind, HX, HY, lerp(-Math.PI / 2, ang, smooth(turn) * (1 - ss(0.3, 0.8, front))), 1, box, kind === 'long' ? 1 : 0.95);
    // volumen: luz cálida desde la izquierda de la habitación, oclusión abajo
    const lx = -m * 0.42; let q = ctx.createRadialGradient(G.midx + lx * L * 0.7, top + R * 0.42, 2, G.midx + lx * L * 0.4, top + R * 0.75, L * 1.15); q.addColorStop(0, 'rgba(255,246,222,.36)'); q.addColorStop(0.45, 'rgba(255,240,210,.08)'); q.addColorStop(1, 'rgba(255,240,210,0)'); ctx.fillStyle = q; ctx.fillRect(...box);
    q = ctx.createLinearGradient(0, -34, 0, 1); q.addColorStop(0, 'rgba(66,24,6,0)'); q.addColorStop(0.6, 'rgba(66,24,6,.13)'); q.addColorStop(1, 'rgba(54,18,4,.42)'); ctx.fillStyle = q; ctx.fillRect(box[0], -36, box[2], 40);
    // muslo
    if (vw < 1) { const hx = lerp(HN.a[0], HN.k[0], 0.5), hy = lerp(HN.a[1], HN.k[1], 0.5), r = hr * 0.72; q = ctx.createRadialGradient(hx - 5, hy - r * 0.55, 1, hx, hy, r * 1.08); q.addColorStop(0, 'rgba(255,244,218,.2)'); q.addColorStop(1, 'rgba(255,244,218,0)'); ctx.globalAlpha = 1 - vw; ctx.fillStyle = q; ctx.fillRect(hx - r * 1.2, hy - r * 1.2, r * 2.4, r * 2.4); const sx = hx + r * 0.95, sy = hy + 1; q = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 0.62); q.addColorStop(0, 'rgba(70,26,6,.2)'); q.addColorStop(1, 'rgba(70,26,6,0)'); ctx.save(); ctx.translate(sx, sy); ctx.scale(0.55, 1.15); ctx.translate(-sx, -sy); ctx.fillStyle = q; ctx.fillRect(sx - r, sy - r, r * 2, r * 2); ctx.restore(); ctx.globalAlpha = 1; }
    if (o.dirt > 0.25) { ctx.fillStyle = `rgba(104,76,40,${(o.dirt - 0.25) * 0.42})`; for (let i = 0; i < 11; i++) { const f = rnd.fur[i + 30]; ctx.beginPath(); ctx.ellipse(G.midx + f[0] * L, G.midy + f[1] * R, 4 + f[2] * 9, 2 + f[3] * 4, f[2], 0, TAU); ctx.fill(); } }
    // sombra de la cabeza sobre el pecho y filo de luz en el lomo
    if (!hdAway) { q = ctx.createRadialGradient(HDX - 3 * turn, HDY + HR * 0.5, HR * 0.55, HDX - 3 * turn, HDY + HR * 0.5, HR * 1.32); q.addColorStop(0, 'rgba(64,22,5,.3)'); q.addColorStop(1, 'rgba(64,22,5,0)'); ctx.fillStyle = q; ctx.fillRect(HDX - 80, HDY - 70, 160, 160); }
    ctx.strokeStyle = 'rgba(255,250,232,.07)'; for (const w of [13, 9, 5, 2.5]) { ctx.lineWidth = w; ctx.beginPath(); let on = false; for (const p of bp) { if (p[1] < G.midy - R * 0.45 && !nearHead(p)) { on ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); on = true; } else on = false; } ctx.stroke(); }
    ctx.restore();
  }
  // ---------- cerca: por delante del cuerpo ----------
  const fr = to > 0 ? 1 : 1 - ss(0.3, 0.6, lat), farIn = to > 0 ? ss(0.36, 0.62, latE) : 0, liftN = ss(0.15, 0.7, HN.up), liftF = ss(0.15, 0.7, HF.up) * ss(0.5, 0.8, latE);
  const near = (h, w, a, leg) => pass(a, () => { under(h, w, leg ? 1 : 0.9); shadeLimb(limb(h, w, 1), h); }); const legN = (1 - ss(0.5, 0.78, latE)) * (1 - liftN);
  pass(liftF, () => { near(HF, WH, 1, 1); footAt(HF, 1); }); near(HN, WH, legN, 1);
  const arm = (h, a) => pass(a, () => { near(h, WF, 1); pawAt(h, 1); }); arm(FF, farIn); arm(FN, fr);

  // ---------- cabeza ----------
  if (!hdAway) pass(away > 0.36 ? 1 - ss(0.36, 0.5, away) : 1, drawHead);

  // pata trasera levantada (rascarse): pasa por delante de la cabeza
  pass(liftN, () => { near(HN, WH, 1, 1); footAt(HN, 1); });
  // ---------- manos junto a la cara, por delante de la cabeza ----------
  const face0 = (h) => (hdAway ? 0 : ss(HDY + HR * 1.12, HDY + HR * 0.72, h.b[1]) * h.up); const kN = face0(FN) * fr, kF = face0(FF);
  if (o.hold && !sil) { const mx = (FN.b[0] + FF.b[0]) / 2 + 1, my = (FN.b[1] + FF.b[1]) / 2 - 2; ctx.save(); ctx.translate(mx, my); o.hold(ctx); ctx.restore(); for (const [h, a] of [[FF, Math.max(farIn, 0.001)], [FN, 1]]) pass(a, () => { shadeLimb(limb(h, WF, 1), h); pawAt(h, 1); }); }
  else { if (kF > 0) pass(kF * Math.max(farIn, 0), () => { shadeLimb(limb(FF, WF, 1), FF); pawAt(FF, 1); }); if (kN > 0) pass(kN, () => { shadeLimb(limb(FN, WF, 1), FN); pawAt(FN, 1); }); }
  if (P.dizzy > 0.4 && !sil) { ctx.fillStyle = '#ffd98a'; for (let i = 0; i < 3; i++) { const a = t * 4 + (i * TAU) / 3; ctx.globalAlpha = 0.5 + 0.4 * Math.sin(a); star(ctx, HDX + Math.cos(a) * HR * 0.95, HDY - HR * 1.15 + Math.sin(a) * 5, 4.4, 4.4, 5, 0.45); } ctx.globalAlpha = 1; }
  if (o.tint && !sil) { ctx.save(); ctx.globalAlpha *= o.tint.a; ctx.fillStyle = o.tint.c; ctx.fill(body); inHead(() => { ctx.fill(head); for (const e of ears) earAt(e, () => ctx.fill(eo)); }); ctx.restore(); }
  if (!sil) specialFront(ctx, sk, fx.filter((f) => f !== 'ruff'), P, t, G);
  ctx.restore();
}

/** mancha de color sobre la esfera de la cabeza, aplastada según el ángulo */
export function spot(ctx, pr, HR, x, y, z, r, col, a = 1, hard = 0.45) {
  const q = pr(x, y, z), l = Math.hypot(x, y, z) || 1; const n = pr(x / l, y / l, z / l); if (n[2] < -0.12 || a <= 0) return; const dir = Math.atan2(n[1], n[0]), sq = Math.max(0.16, Math.min(1, n[2] * 1.15 + 0.12)); ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(dir); ctx.scale(sq, 1); const g = ctx.createRadialGradient(0, 0, r * HR * hard, 0, 0, r * HR); g.addColorStop(0, alpha(col, a)); g.addColorStop(1, alpha(col, 0)); ctx.fillStyle = g; ctx.fillRect(-r * HR, -r * HR, r * HR * 2, r * HR * 2); ctx.restore();
}
function tail(ctx, sk, x, y, P, t, base, sil) {
  const w = Math.sin(t * 2.1) * 0.05 + P.tail * 0.3, big = { long: 1.9, paddle: 1.5, fluff: 1.5, fox: 1.7, redpanda: 1.7, rings: 1.6, tiger: 1.2, comet: 1.6, flame: 1.5, phoenix: 1.8, aurora: 1.9, crystal: 1.2, fin: 1.4, leaf: 1.2 }[sk.tail] || 1; const furry = !['stub', 'long', 'paddle'].includes(sk.tail); ctx.save(); ctx.translate(x, y); ctx.rotate(-0.35 + w); const p = new Path2D(), l = 10 * big, h = furry ? 6.5 + big * 2 : sk.tail === 'paddle' ? 5.5 : 3.6; p.moveTo(6, -h * 0.7); p.quadraticCurveTo(-l * 0.7, -h, -l, furry ? -h * 0.6 : 0); p.quadraticCurveTo(-l * 0.7, h * 0.7, 6, h * 0.7); p.closePath();
  if (sil) ctx.fillStyle = sil; else { const c = { fox: '#fff6ea', redpanda: '#7a2a12', rings: '#35292a', comet: '#a05cff', flame: '#ff8a2a', phoenix: '#ffd24a', aurora: hue(t * 30 + 200, 80, 82), crystal: '#d8f4ff', fin: '#ff8f5a', leaf: '#8cc97a', paddle: '#5a3a2c' }[sk.tail]; const g = ctx.createLinearGradient(4, 0, -l, 0); g.addColorStop(0, furry ? base : sk.paw); g.addColorStop(1, c || (furry ? light(base, 0.25) : dark(sk.paw, 0.08))); ctx.fillStyle = g; } ctx.fill(p); ctx.restore();
}

// ---------- cara ----------
function face(ctx, sk, P, pr, HR, t, nose, base, A, m) {
  const ex = 0.6, ey = -0.13, ez = 0.62; const r = HR * 0.193 * sk.eyeS;
  for (const s of [-1, 1]) {
    const q = pr(s * ex, ey, ez), n = pr(s * 0.72, -0.1, 0.68); if (n[2] < 0.07) continue; const w = clamp(n[2] * 1.05 + 0.2, 0.18, 1), e = clamp(P.eye, 0, 1.2); ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate((P.brow || 0) * -s * 0.18); ctx.scale(w, 1);
    const g0 = ctx.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 1.75); g0.addColorStop(0, `rgba(50,18,4,${0.14 + 0.24 * Math.min(1, e) * (1 - P.happy)})`); g0.addColorStop(1, 'rgba(50,18,4,0)'); ctx.fillStyle = g0; ctx.fillRect(-r * 2, -r * 2, r * 4, r * 4);
    if (P.happy > 0.5 || e < 0.16) { ctx.strokeStyle = 'rgba(38,14,6,.92)'; ctx.lineWidth = r * 0.36; ctx.beginPath(); if (P.happy > 0.5) { ctx.moveTo(-r * 0.95, r * 0.35); ctx.quadraticCurveTo(0, -r * 1.05, r * 0.95, r * 0.35); } else { ctx.moveTo(-r * 0.98, -r * 0.05); ctx.quadraticCurveTo(0, r * 0.72, r * 0.98, -r * 0.05); } ctx.stroke(); ctx.restore(); continue; }
    if (sk.eyeGlow) { const gg = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.6); gg.addColorStop(0, alpha(sk.eyeGlow, 0.5)); gg.addColorStop(1, alpha(sk.eyeGlow, 0)); ctx.fillStyle = gg; ctx.fillRect(-r * 3, -r * 3, r * 6, r * 6); }
    const ry = r * Math.min(1.1, 0.12 + e * 0.92), bead = sk.bead || (sk.eye === '#3a1208' ? '#2a120a' : sk.eye); if (P.white > 0.15) { ctx.fillStyle = `rgba(255,248,240,${clamp(P.white)})`; ctx.beginPath(); ctx.ellipse(-P.px * s * 0 - r * 0.16 * Math.sign(P.px || 1), 0, r * 1.14, ry * 1.1, 0, 0, TAU); ctx.fill(); }
    const rr = r * (1 + P.white * 0.02); ctx.beginPath(); ctx.ellipse(0, r * (1 - Math.min(1, e)) * 0.25, rr, ry, 0, 0, TAU); const g = ctx.createRadialGradient(r * 0.12, r * 0.5, r * 0.1, 0, 0, r * 1.1); g.addColorStop(0, light(bead, 0.34)); g.addColorStop(0.55, dark(bead, 0.12)); g.addColorStop(1, dark(bead, 0.62)); ctx.fillStyle = g; ctx.fill(); ctx.save(); ctx.clip();
    const hx = (-m * 0.3 + P.px * 0.22) * r / Math.max(0.5, w), hy = (-0.4 + P.py * 0.16) * r; ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.ellipse(hx, hy, r * 0.27 / Math.max(0.55, w), r * 0.29, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,250,240,.42)'; ctx.beginPath(); ctx.arc(hx + m * r * 0.56, hy + r * 0.8, r * 0.13, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,225,190,.22)'; ctx.lineWidth = r * 0.16; ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0.5, 2.4); ctx.stroke(); ctx.restore();
    if (e < 0.92) { ctx.strokeStyle = 'rgba(38,14,6,.6)'; ctx.lineWidth = r * 0.2; ctx.beginPath(); ctx.ellipse(0, r * (1 - e) * 0.25, rr, ry, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); } ctx.restore();
  }
  // hocico: tiembla a ráfagas, como al olfatear
  const burst = clamp(Math.sin(t * 1.9 + Math.sin(t * 0.7) * 2) * 0.5 + 0.55 * P.sniff), tw = Math.sin(t * 34) * 0.028 * burst * (0.5 + P.sniff);
  const side = Math.sin(A), pads = [-1, 1].map((s) => pr(s * 0.17, 0.42 + tw * 0.5, 1.05)); const my = pr(0, 0.52 + tw * 0.4, 1.0);
  const wl = (s, i) => { const o0 = pr(s * (0.22 + (i % 2) * 0.06), 0.38 + (i - 2) * 0.05, 0.98); if (o0[2] < -0.35) return; const sw = Math.sin(t * 30 + i) * 0.05 * burst + Math.sin(t * 1.4 + i * 2) * 0.03; const e = pr(s * (1.28 + (i % 3) * 0.1), 0.02 + i * 0.19 + sw, 0.62 - i * 0.05), k = pr(s * 0.75, 0.2 + i * 0.09 + sw * 0.5, 0.95); ctx.moveTo(o0[0], o0[1]); ctx.quadraticCurveTo(k[0], k[1], e[0], e[1]); };
  if (P.hs > 0) { ctx.lineWidth = 0.85; ctx.strokeStyle = 'rgba(60,30,15,.28)'; ctx.save(); ctx.translate(0, 0.8); ctx.beginPath(); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) wl(s, i); ctx.stroke(); ctx.restore(); ctx.strokeStyle = 'rgba(255,252,244,.78)'; ctx.beginPath(); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) wl(s, i); ctx.stroke(); }
  if (my[2] < -0.25) return; const vis = clamp((my[2] + 0.25) * 3);
  // boca
  if (P.mouth > 0.06) { const o1 = P.mouth, mx = pr(0, 0.6 + o1 * 0.12, 0.96), w = Math.max(0.35, Math.cos(A)), rw = HR * (0.13 + o1 * 0.1) * w, rh = HR * (0.05 + o1 * 0.24); ctx.globalAlpha = vis; ctx.fillStyle = '#6a1e1c'; ctx.beginPath(); ctx.ellipse(mx[0], mx[1], rw, rh, side * -0.25, 0, TAU); ctx.fill(); if (P.tongue > 0.1) { ctx.fillStyle = '#ee8a86'; ctx.beginPath(); ctx.ellipse(mx[0], mx[1] + rh * 0.45, rw * 0.72, rh * 0.5, side * -0.25, 0, TAU); ctx.fill(); } ctx.fillStyle = `rgba(255,246,223,${clamp((o1 - 0.12) * 8)})`; const tw2 = HR * 0.055 * w; for (const s of [-1, 1]) { ctx.beginPath(); ctx.roundRect(mx[0] + s * tw2 - tw2 * 0.85, mx[1] - rh * 0.98, tw2 * 1.7, HR * 0.13, 1); ctx.fill(); } ctx.globalAlpha = 1; }
  // almohadillas del bigote
  for (const q of pads) { const g = ctx.createRadialGradient(q[0], q[1] - 1, 0.5, q[0], q[1], HR * 0.24); g.addColorStop(0, alpha(light(sk.mask, 0.35), 0.75)); g.addColorStop(1, alpha(sk.mask, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], HR * 0.24, 0, TAU); ctx.fill(); }
  const nx = nose[0], ny = nose[1] + tw * HR, nw = HR * 0.135 * Math.max(0.55, Math.abs(Math.cos(A)) * 0.6 + 0.45), nh = HR * 0.1; ctx.globalAlpha = vis; ctx.strokeStyle = 'rgba(72,28,16,.55)'; ctx.lineWidth = 1.15; const mm = pr(0, 0.45 + tw * 0.5, 1.08), sm = P.smile || 0; ctx.beginPath(); ctx.moveTo(nx, ny + nh); ctx.lineTo(mm[0], mm[1]); if (P.mouth < 0.3) for (const s of [-1, 1]) { const e = pr(s * 0.22, 0.52 - sm * 0.07, 0.92), k = pr(s * 0.09, 0.56 + sm * 0.03, 1.02); if (e[2] < -0.05) continue; ctx.moveTo(mm[0], mm[1]); ctx.quadraticCurveTo(k[0], k[1], e[0], e[1]); } ctx.stroke();
  const np = new Path2D(); np.moveTo(nx - nw, ny - nh * 0.6); np.quadraticCurveTo(nx, ny - nh * 1.35, nx + nw, ny - nh * 0.6); np.quadraticCurveTo(nx + nw * 0.8, ny + nh * 0.5, nx, ny + nh); np.quadraticCurveTo(nx - nw * 0.8, ny + nh * 0.5, nx - nw, ny - nh * 0.6); np.closePath(); const g = ctx.createLinearGradient(0, ny - nh, 0, ny + nh); g.addColorStop(0, light(sk.nose, 0.22)); g.addColorStop(1, dark(sk.nose, 0.18)); ctx.fillStyle = g; ctx.fill(np); ctx.fillStyle = 'rgba(80,16,14,.55)'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(nx + s * nw * 0.42, ny + nh * 0.12, nw * 0.17, nh * 0.22, s * 0.5, 0, TAU); ctx.fill(); } ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(nx - m * nw * 0.2, ny - nh * 0.62, nw * 0.36, nh * 0.2, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
}

/** Mezcla exponencial hacia la postura objetivo */
export function blendPose(cur, target, rate, dt) { const k = 1 - Math.exp(-rate * dt); for (const key in target) { const v = target[key]; cur[key] = cur[key] === undefined ? v : cur[key] + (v - cur[key]) * k; } return cur; }
