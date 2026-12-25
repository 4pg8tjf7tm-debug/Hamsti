// Biblioteca de posturas. Cada función devuelve un objetivo completo sobre POSE0; `ph` es la fase (radianes de zancada o segundos).
// Convenio de las patas: «n» es la del lado del espectador (a la izquierda cuando se le ve de frente) y «f» la del otro lado. x hacia delante, y negativa hacia arriba.
// Los ciclos de marcha separan apoyo y vuelo: durante el apoyo el pie retrocede a la misma velocidad que avanza el cuerpo, así no patina.
import { POSE0 } from './rig.js';
import { TAU, clamp, smooth } from '../core/math.js';
const S = Math.sin, C = Math.cos;
const mk = (o) => ({ ...POSE0, ...o });

/** zancada (unidades del cuerpo) que recorre cada ciclo; quien mueve al hámster la usa para avanzar la fase */
export const STRIDE = { walk: 36, trot: 54, run: 84, wheel: 84, climb: 32, creep: 26, back: 26 };
const foot = (u, duty, st, lift) => { u -= Math.floor(u); if (u < duty) return [st - 2 * st * (u / duty), 0]; const k = (u - duty) / (1 - duty), e = smooth(k); return [-st + 2 * st * e, -S(Math.PI * Math.pow(k, 0.8)) * lift]; };
/** apoyo de las cuatro patas: desfases [trasera cercana, delantera cercana, trasera lejana, delantera lejana] */
function legs(ph, off, duty, st, lift, o = {}) {
  const u = ph / TAU, [hn, fn, hf, ff] = off.map((k, i) => foot(u + k, duty, st * (i % 2 ? o.f ?? 1 : 1), lift * (i % 2 ? 0.85 : 1))); const hx = o.hx ?? -21, fx = o.fx ?? 27;
  return { bnx: hx + hn[0], bny: hn[1], fnx: fx + fn[0], fny: fn[1], bfx: hx + 7 + hf[0], bfy: hf[1], ffx: fx + 7 + ff[0], ffy: ff[1] };
}
const LATERAL = [0, 0.75, 0.5, 0.25]; // trasera izq. → delantera izq. → trasera der. → delantera der.
const DIAGONAL = [0, 0.5, 0.5, 0];
// Sentado de frente y en tres cuartos: base de muchas posturas
const sitF = { hx: 0, hy: -35, hr: 40, bx: 0, by: -45, br: 36, cx: 0, cy: -60, cr: 28, hdx: 0, hdy: -90, yaw: 0, px: 0, front: 1, bnx: -21, bfx: 21, fnx: -11, fny: -47, ffx: 11, ffy: -47, arms: 1 };
const sit34 = { hx: -9, hy: -36, hr: 39, bx: -2, by: -43, br: 36, cx: 8, cy: -59, cr: 29, hdx: 17, hdy: -88, yaw: 0.42, front: 0.55, bnx: 0, bfx: 25, fnx: 14, fny: -49, ffx: 30, ffy: -50, arms: 1, px: 0.25 };
const low = { hx: -25, hy: -38, hr: 35.5, bx: -2, by: -36, br: 33, cx: 20, cy: -34, cr: 27.5, hdx: 46, hdy: -48, fnx: 27, ffx: 34, bnx: -18, bfx: -10 };

export const POSES = {
  stand: (t) => mk({ ...low, hy: -38 + S(t * 2.4) * 0.5, by: -36 + S(t * 2.4 + 0.3) * 0.6, cy: -34.5 + S(t * 2.4 + 0.5) * 0.5, hdy: -49 + S(t * 2.4 + 0.8) * 0.7 }),
  // paso: secuencia lateral, siempre dos o tres pies en el suelo, el lomo ondula con cada apoyo
  walk: (ph) => mk({ ...low, ...legs(ph, LATERAL, 0.68, 12.2, 7), hy: -39.5 + S(ph * 2 + 0.4) * 1.1, by: -37 + S(ph * 2 + 1.2) * 0.7, cy: -35.5 + S(ph * 2 + 2.1) * 1.1, hdx: 47 + S(ph * 2 + 0.5) * 0.9, hdy: -49 + S(ph * 2 + 2.6) * 1.1, hdr: 0.02 + S(ph) * 0.02, rot: S(ph + 0.6) * 0.012, ear: 0.82, sniff: 0.8 }),
  // paso cauteloso, pegado al suelo y con el cuerpo estirado
  creep: (ph) => mk({ ...low, ...legs(ph, LATERAL, 0.74, 9.6, 5), hx: -30, hy: -34 + S(ph * 2) * 0.7, by: -32, cx: 25, cy: -30 + S(ph * 2 + 2) * 0.7, hdx: 56, hdy: -38, hdr: -0.04, pitch: 0.12, ear: 1, eye: 1.08, sniff: 1.6 }),
  back: (ph) => mk({ ...low, ...legs(-ph, LATERAL, 0.72, 9, 6), hy: -39 + S(ph * 2), hdx: 43, hdy: -51, ear: 0.6, eye: 1.05, white: 0.15 }),
  // trote corto: pares diagonales
  trot: (ph) => mk({ ...low, ...legs(ph, DIAGONAL, 0.52, 14, 9.5), hy: -40.5 - Math.abs(S(ph)) * 1.8, by: -38 - Math.abs(S(ph)) * 1.6, cy: -36.5 - Math.abs(S(ph + 0.4)) * 1.8, hdx: 49, hdy: -50 - Math.abs(S(ph + 0.7)) * 1.6, hdr: -0.03, ear: 0.55, yaw: 0.68, sniff: 0.3 }),
  // carrera: medio salto; las traseras empujan juntas y la columna se recoge y se estira
  run: (ph) => { const g = C(ph - 0.35); return mk({ ...low, ...legs(ph, [0, 0.5, 0.09, 0.41], 0.42, 17.6, 12, { hx: -20, fx: 30 }), hx: -28 + g * 6, hy: -41 - g * 2.2, by: -38 - g * 5, br: 33 - g * 1.2, cx: 23 - g * 4.5, cy: -37 + g * 1.4, hdx: 53 - g * 3.5, hdy: -48 + g * 1.6, hdr: -0.05 + S(ph) * 0.045, rot: S(ph + 0.35) * 0.055, lift: -Math.max(0, S(ph * 2 - 1.1)) * 3.4, ear: 0.18, yaw: 0.72, px: 0.45, sniff: 0, sx: 1 - g * 0.02, sy: 1 + g * 0.02 }); },
  wheel: (ph) => { const g = C(ph - 0.35); return mk({ ...low, ...legs(ph, [0, 0.5, 0.1, 0.4], 0.44, 17, 11, { hx: -20, fx: 31 }), hx: -27 + g * 4.6, hy: -41 - g * 1.8, by: -38 - g * 3.6, cx: 23 - g * 3.4, cy: -39 + g * 1.4, hdx: 52 - g * 2.6, hdy: -53 + g * 1.8, hdr: -0.13 + S(ph) * 0.035, rot: S(ph + 0.35) * 0.04, ear: 0.22, yaw: 0.72, px: 0.5, smile: 0.5, sniff: 0 }); },
  sit: (t) => mk({ ...sit34, hy: -36 + S(t * 2.2) * 0.6, by: -43 + S(t * 2.2 + 0.4) * 0.8, hdy: -88 + S(t * 2.2 + 0.6) * 0.9 }),
  sitFront: (t) => mk({ ...sitF, by: -45 + S(t * 2.2 + 0.4) * 0.8, hdy: -90 + S(t * 2.2) * 0.9, fny: -47 + S(t * 2.2 + 1) }),
  // de pie sobre las traseras, olfateando el aire
  rear: (t) => mk({ hx: -4, hy: -36, hr: 37, bx: 1, by: -56, br: 32, cx: 7, cy: -78, cr: 26.5, hdx: 16, hdy: -109 + S(t * 5) * 0.8, hdr: -0.16 + S(t * 1.3) * 0.05, pitch: 0.42, yaw: 0.5, front: 0.6, bnx: -7, bfx: 19, fnx: 12, fny: -66 + S(t * 2), ffx: 27, ffy: -69 + S(t * 2 + 0.6), arms: 1, ear: 1.05, sniff: 1.7, eye: 1.04 }),
  // manos apoyadas en una pared o en el cristal
  lean: (t) => mk({ hx: -10, hy: -36, hr: 37, bx: 3, by: -52, br: 32, cx: 18, cy: -73, cr: 27, hdx: 30, hdy: -102 + S(t * 4.4) * 1, hdr: -0.2, pitch: 0.4, yaw: 0.62, front: 0.35, bnx: -10, bfx: 7, fnx: 50, fny: -62, ffx: 54, ffy: -70, arms: 1, ear: 1, sniff: 1.5 }),
  look: (t) => mk({ ...sit34, yaw: S(t * 0.7) * 0.8, px: S(t * 0.7 + 0.5) * 0.7, hdy: -92, ear: 1, sniff: 1 }),
  stare: (t) => mk({ ...sitF, hdy: -89 + S(t * 1.8) * 0.8, ear: 0.9, py: 0.05, eye: 1.05 }),
  sniff: (t) => mk({ ...low, hdy: -58 + S(t * 6) * 0.9, hdx: 49, cy: -37, pitch: 0.34, hdr: -0.1 + S(t * 1.7) * 0.04, sniff: 1.8, ear: 0.98, eye: 0.95 }),
  sniffLow: (t) => mk({ ...low, hx: -27, cx: 24, cy: -31, hdx: 54 + S(t * 2.1) * 2.4, hdy: -32 + S(t * 5) * 0.8, hdr: 0.26, pitch: -0.3, sniff: 2, ear: 0.8, eye: 0.85, py: 0.5 }),
  eat: (t) => { const k = S(t * 14), chew = clamp(S(t * 0.9) * 3 + 1.4); return mk({ ...sit34, hdy: -83 + k * 0.7 * chew, hdr: 0.1, pitch: -0.12, fnx: 21, fny: -65 + k * 0.6 * chew, ffx: 34, ffy: -66 + k * 0.6 * chew, mouth: 0.05 + 0.1 * Math.abs(k) * chew, chk: 0.2 + 0.14 * S(t * 7) * chew, py: 0.35, px: 0.3, ear: 0.72, sniff: 0.2 }); },
  bowl: (t) => { const c = clamp(S(t * 1.3) * 3 + 1); return mk({ ...low, hy: -40, cx: 24, cy: -33, hdx: 55, hdy: lerpN(-46, -36, c) + S(t * 9) * 1.1, hdr: 0.1 + 0.24 * c, pitch: -0.2 - 0.3 * c, mouth: 0.05 + 0.14 * Math.abs(S(t * 13)), chk: 0.3 + 0.08 * S(t * 6.5), ear: 0.68, py: 0.5 }); },
  drink: (t) => mk({ hx: -20, hy: -37, hr: 37, cx: 13, cy: -55, cr: 28, by: -45, br: 34, hdx: 33, hdy: -80 + S(t * 9) * 1, hdr: -0.26, pitch: 0.35, bnx: -16, bfx: -3, fnx: 30, fny: -44, ffx: 37, ffy: -49, arms: 1, front: 0.15, mouth: 0.12 + 0.06 * S(t * 9), tongue: 0.9, eye: 0.8, ear: 0.65, sniff: 0.1 }),
  // ovillo: nariz metida bajo el cuerpo, el costado sube y baja despacio
  sleep: (t) => { const b = S(t * 1.15), tw = Math.max(0, S(t * 0.37 + 1) - 0.985) * 40; return mk({ hx: -16, hy: -31 - b * 0.9, hr: 36, bx: 1, by: -31 - b * 1.2, br: 36, cx: 15, cy: -27 - b * 0.7, cr: 30, hdx: 29, hdy: -26 - b * 0.7, hdr: 0.34 + tw * 0.03, yaw: 0.42, pitch: -0.24, eye: 0, ear: 0.28, earR: tw * 0.2, fnx: 30 + tw, ffx: 36, bnx: -10, bfx: 0, smile: 0.3, sy: 1 + b * 0.014, front: 0.12, sniff: 0, hs: 1 }); },
  sleepFlat: (t) => { const b = S(t * 1.1); return mk({ hx: -28, hy: -25 - b * 0.8, hr: 32, bx: -4, by: -24 - b * 1.1, br: 30, cx: 20, cy: -21 - b * 0.6, cr: 26, hdx: 43, hdy: -21 - b * 0.5, hdr: 0.16, yaw: 0.52, pitch: -0.16, eye: 0, ear: 0.3, fnx: 45, ffx: 53, bnx: -47, bfx: -36, smile: 0.3, sy: 1 + b * 0.012, sniff: 0 }); },
  sleepBack: (t) => { const b = S(t * 1.05); return mk({ hx: -24, hy: -29, hr: 35, bx: -2, by: -31 - b * 1.4, br: 35, cx: 20, cy: -27, cr: 30, hdx: 49, hdy: -26, hdr: 0.3, yaw: 0.1, pitch: 0.7, eye: 0, ear: 0.24, fnx: 10, fny: -54 - b, ffx: 29, ffy: -52 + b, bnx: -46, bny: -44 + b * 1.5, bfx: -28, bfy: -50, arms: 1, mouth: 0.08 + 0.05 * b, front: 0.95, sniff: 0 }); },
  // aseo en su orden natural: hocico → cara → orejas → costado → barriga
  groomNose: (t) => { const k = S(t * 17); return mk({ ...sit34, hdy: -83, hdr: 0.14, pitch: -0.15, eye: 0.3, fnx: 21 + k * 1.6, fny: -68 + k * 2.4, ffx: 34 - k * 1.4, ffy: -68 - k * 2, ear: 0.62, arms: 2, sniff: 0 }); },
  groom: (t) => { const u = (t * 2.1) % 1, k = S(u * Math.PI), a = 1 - k; return mk({ ...sit34, hdy: -81 + k * 4, hdr: 0.1 + k * 0.12, pitch: -0.12 - k * 0.22, eye: 0, fnx: 22 - k * 13, fny: -68 - k * 17, ffx: 34 + k * 3, ffy: -68 - k * 16, ear: 0.75 - k * 0.55, arms: 2, sniff: 0, smile: 0.2 * a }); },
  groomEar: (t) => { const u = (t * 2.3) % 1, k = S(u * Math.PI); return mk({ ...sit34, hdr: -0.2 - k * 0.14, hdx: 14, hdy: -79 + k * 3, fnx: 1 + (1 - k) * 19, fny: -87 + (1 - k) * 19, ffx: 31, ffy: -62, eye: 0.2, ear: 0.7, earR: -0.65 * k, arms: 2, yaw: 0.22, sniff: 0 }); },
  groomBody: (t) => { const k = S(t * 9); return mk({ ...sit34, hx: -6, hdx: 3, hdy: -66 + k * 1.8, hdr: -0.5 + k * 0.05, yaw: -0.95, pitch: -0.55, eye: 0.25, fnx: 6, fny: -38, ffx: 24, ffy: -38, mouth: 0.08, tongue: 0.6, ear: 0.5, sniff: 0 }); },
  groomBelly: (t) => { const k = S(t * 8); return mk({ ...sitF, hdy: -72 + k * 2, hdr: 0.12, pitch: -0.8, eye: 0.2, fnx: -12, fny: -44 + k * 4, ffx: 12, ffy: -42 - k * 4, mouth: 0.08, tongue: 0.7, ear: 0.6, sniff: 0 }); },
  // rascarse la oreja con la pata trasera
  scratch: (t) => { const c = t % 1.5, on = smooth(clamp(c / 0.16)) * (1 - smooth(clamp((c - 1.02) / 0.2))), a = t * 27, k = S(a), q = C(a), rest = 1 - on; return mk({ ...low, hx: -17, hy: -34, hr: 36.5, bx: -1, by: -38, br: 34, cx: 15, cy: -41, cr: 28, hdx: 31 - on * 1.5, hdy: -60 + k * 0.7 * on + rest * -2, hdr: 0.2 + on * 0.16 + k * 0.018 * on, yaw: 0.36, pitch: -0.05, bnx: 9 + (q * 5) * on + rest * 2, bny: -46 + (k * 6) * on + rest * 6, bfx: -13, fnx: 25, ffx: 33, eye: 0.06 + rest * 0.5, smile: 0.3 + on * 0.5, ear: 0.55, earL: -0.35 * on + k * 0.16 * on, sniff: 0, rot: -0.035 + k * 0.011 * on, sx: 1 + k * 0.006 * on }); },
  shakeOff: (t) => { const k = S(t * 42); return mk({ ...low, hy: -39, hdr: k * 0.12, hdy: -50, rot: k * 0.025, eye: 0.1, ear: 0.4 + k * 0.4, sx: 1 + k * 0.012, sniff: 0 }); },
  stretch: (t, k = 1) => mk({ hx: -32, hy: -41 - 8 * k, hr: 34, bx: -3, by: -35 + 4 * k, br: 28 + 3 * (1 - k), cx: 30, cy: -31 + 6 * k, cr: 25, hdx: 62, hdy: -48 + 10 * k, hdr: -0.2 * k, pitch: 0.3, fnx: 55, ffx: 62, bnx: -42, bfx: -33, eye: 0, mouth: 0.75 * k, tongue: 0.6 * k, ear: 0.2, smile: 0.3, sniff: 0 }),
  yawn: (t) => mk({ ...sit34, hdy: -92, hdr: -0.24, pitch: 0.35, eye: 0, mouth: 1, tongue: 0.7, ear: 0.18, fny: -45, ffy: -46, sniff: 0 }),
  // excavar: las manos tiran tierra bajo el pecho y cada poco patea hacia atrás
  dig: (t) => { const a = t * 19, kick = smooth(clamp(S(t * 2.2) * 5 - 3.4)), w = 1 - kick, up = (p) => Math.min(0, S(p) * 8 - 4) * w; return mk({ ...low, hx: -24, hy: -44, hr: 36, by: -38, cx: 20, cy: -31, hdx: 44, hdy: -31 + S(a) * 1.1, hdr: 0.36, pitch: -0.45, fnx: 40 + C(a) * 9 * w, fny: up(a), ffx: 45 + C(a + Math.PI) * 9 * w, ffy: up(a + Math.PI), bnx: -21 - kick * 13 * (0.5 + 0.5 * S(t * 30)), bfx: -13 - kick * 12 * (0.5 - 0.5 * S(t * 30)), bny: -kick * 5, ear: 0.45, eye: 0.7, py: 0.7, rot: 0.05, sniff: 0.6 }); },
  freeze: (t) => mk({ ...sit34, hdy: -95, hdx: 18, ear: 1.2, eye: 1.16, white: 0.3, px: 0, smile: 0, fny: -52, ffy: -53, sy: 1.02, sniff: 0 }),
  scared: (t) => mk({ ...low, hx: -23, hy: -32, hr: 33, by: -29, br: 31, cx: 16, cy: -27, cr: 27, hdx: 36, hdy: -31, hdr: 0.06, ear: -0.05, eye: 1.14, white: 0.5, brow: -0.5, smile: -0.3, shake: 0.8, px: 0.1, sniff: 0 }),
  hide: (t) => mk({ ...low, hx: -22, hy: -30, hr: 33, by: -28, br: 31, cx: 14, cy: -26, cr: 27, hdx: 33, hdy: -31, ear: 0.3, eye: 0.95, white: 0.2, px: S(t * 0.8) * 0.8, smile: -0.1, sniff: 0.9 }),
  loaf: (t) => { const b = S(t * 1.6); return mk({ ...low, hx: -21, hy: -33 - b * 0.6, hr: 35, by: -32 - b * 0.4, br: 34, cx: 15, cy: -31 - b * 0.6, cr: 30, hdx: 36, hdy: -43 - b * 0.8, ear: 0.62, eye: 0.62, smile: 0.35, fnx: 28, ffx: 35, bnx: -10, bfx: -1, yaw: 0.48, sniff: 0.25 }); },
  beg: (t) => mk({ hx: 0, hy: -36, hr: 37, bx: 0, by: -55, br: 32, cx: 0, cy: -76, cr: 26.5, hdx: 0, hdy: -107 + S(t * 3) * 1, yaw: S(t * 0.9) * 0.25, front: 1, bnx: -17, bfx: 17, fnx: -14, fny: -72 + S(t * 5) * 3, ffx: 14, ffy: -72 - S(t * 5) * 3, arms: 1, pitch: 0.2, ear: 1, eye: 1.05, py: -0.2, smile: 0.4, sniff: 1.4 }),
  celebrate: (t) => { const j = Math.abs(S(t * 6)); return mk({ ...sitF, lift: -20 * j, hdy: -92, fnx: -27, fny: -78, ffx: 27, ffy: -78, happy: 0.9, mouth: 0.3, ear: 1, smile: 0.9, sy: 0.97 + j * 0.06, sx: 1.03 - j * 0.04 }); },
  dangle: (t) => { const w = S(t * 3.2); return mk({ hx: -3 - w * 4, hy: -28, hr: 33, bx: 0, by: -48, br: 30, cx: 2, cy: -69, cr: 26, hdx: 3, hdy: -95, hdr: w * 0.04, yaw: 0.12, front: 1, bnx: -14 - w * 5, bny: 4, bfx: 13 - w * 5, bfy: 5, fnx: -20, fny: -60 + w * 3, ffx: 21, ffy: -60 - w * 3, arms: 1, ear: 0.75, eye: 1.08, white: 0.2, smile: 0 }); },
  tumble: (t) => { const a = t * 11; return mk({ hx: -11, hy: -38, hr: 38, bx: 0, by: -38, br: 37, cx: 11, cy: -40, cr: 31, hdx: 20, hdy: -54, yaw: 0.2, dizzy: 0.8, mouth: 0.3, fnx: -18 + C(a) * 6, fny: -60 + S(a) * 7, ffx: 38 + S(a) * 6, ffy: -54 + C(a) * 8, bnx: -36 + S(a) * 7, bny: -10 + C(a) * 5, bfx: 20 + C(a) * 7, bfy: -10 + S(a) * 8, arms: 1, front: 0.7, ear: 0.3 }); },
  dizzy: (t) => mk({ ...sit34, hdr: S(t * 3) * 0.18, hdx: 17 + C(t * 3) * 5, dizzy: 1, mouth: 0.1, fny: -43, ffy: -41, ear: 0.45, smile: 0, sniff: 0 }),
  balance: (t) => { const k = t * 14; return mk({ ...low, ...legs(k, DIAGONAL, 0.6, 8, 5, { hx: -32, fx: 34 }), hy: -34, cy: -31, by: -31, hdy: -44, ear: 0.35, eye: 1.1, white: 0.3, brow: -0.3, smile: -0.1, rot: S(t * 6) * 0.05 }); },
  sad: (t) => mk({ ...low, hy: -33, hr: 35, by: -31, br: 33, cx: 16, cy: -29, cr: 28, hdx: 38, hdy: -34 + S(t * 1.4) * 0.6, hdr: 0.16, pitch: -0.3, ear: 0.12, eye: 0.62, brow: -0.6, smile: -0.4, py: 0.5, px: 0.1, sniff: 0.1 }),
  sulk: (t) => mk({ ...sit34, yaw: -0.5, px: -0.8, brow: 0.5, smile: -0.4, eye: 0.7, fnx: 16, fny: -50, ffx: 28, ffy: -49, ear: 0.45 }),
  hug: (t) => mk({ ...sit34, happy: 0.9, hdr: 0.16, hdy: -83 + S(t * 2) * 0.8, fnx: 32, fny: -47, ffx: 40, ffy: -56, smile: 0.7, blush: 0.6, ear: 0.6, sniff: 0.2 }),
  push: (t) => mk({ ...low, ...legs(t * 9, LATERAL, 0.7, 10, 6), hx: -28, hy: -40, cx: 23, cy: -44, hdx: 43, hdy: -56, fnx: 47, fny: -36 + S(t * 9) * 2, ffx: 51, ffy: -42 - S(t * 9), arms: 1, brow: 0.2, eye: 0.95, rot: 0.02, px: 0.6 }),
  nudge: (t) => mk({ ...low, hx: -27, cx: 24, cy: -33, hdx: 52 + S(t * 3) * 3, hdy: -40, hdr: 0.1, pitch: -0.1, sniff: 1.6, ear: 0.9, eye: 1.02 }),
  box: (t) => { const a = Math.max(0, S(t * 8)) ** 2, b = Math.max(0, S(t * 8 + Math.PI)) ** 2; return mk({ hx: -6, hy: -36, hr: 37, bx: 2, by: -55, br: 32, cx: 11 + (a + b) * 2, cy: -76, cr: 26.5, hdx: 23 + (a + b) * 2, hdy: -104 + S(t * 8) * 1.4, hdr: 0.02, pitch: 0.42, yaw: 0.25, front: 0.4, bnx: -11, bfx: 20, fnx: 28 + a * 24, fny: -68 - a * 10, ffx: 32 + b * 24, ffy: -72 - b * 9, arms: 1, ear: 0.95, eye: 1.02, rot: 0.02 + (a - b) * 0.03 }); },
  bat: (t) => { const k = Math.max(0, S(t * 7)); return mk({ ...low, hx: -22, hy: -38, cx: 20, cy: -42, hdx: 40, hdy: -60, hdr: 0.06, fnx: 40 + k * 9, fny: -23 - k * 12, ffx: 33, ear: 0.9, py: 0.5, arms: 0, rot: -0.03 }); },
  chew: (t) => { const k = S(t * 16); return mk({ ...low, cx: 23, cy: -38, hdx: 49 + k * 0.5, hdy: -50 + k * 0.9, hdr: 0.06 + k * 0.03, mouth: 0.14 + 0.14 * Math.abs(k), eye: 0.7, fnx: 49, fny: -32, ffx: 53, ffy: -36, arms: 1, ear: 0.6, sniff: 0 }); },
  bathe: (t) => mk({ hx: -20, hy: -30, hr: 35, by: -29, br: 34, cx: 16, cy: -29, cr: 30, hdx: 38, hdy: -36, rot: S(t * 5) * 0.5, lift: -4, eye: 0.1, fnx: 32, fny: -22 + S(t * 12) * 7, ffx: 38, ffy: -20 - S(t * 12) * 6, bnx: -18, bny: -12 + C(t * 12) * 7, bfx: -8, bfy: -10 - C(t * 12) * 6, arms: 1, smile: 0.5, ear: 0.4, sniff: 0 }),
  climb: (ph) => mk({ ...low, ...legs(ph, LATERAL, 0.66, 11, 9), hy: -39, cy: -37, hdx: 48, hdy: -52, rot: -0.42, ear: 0.75, py: -0.4 }),
  jump: () => mk({ ...low, lift: -30, hx: -30, cx: 24, hdx: 54, hdy: -50, fnx: 46, fny: -22, ffx: 52, ffy: -27, arms: 1, bnx: -47, bny: -9, bfx: -39, bfy: -7, rot: -0.18, ear: 0.2, eye: 1.06, sniff: 0 }),
  dance: (t) => mk({ ...sitF, hdx: S(t * 7) * 7, hdr: S(t * 7) * 0.16, hx: -S(t * 7) * 5, fnx: -25, fny: -62 - S(t * 14) * 10, ffx: 25, ffy: -62 + S(t * 14) * 10, happy: 0.9, smile: 0.9, lift: -Math.abs(S(t * 7)) * 6 }),
  think: (t) => mk({ ...sit34, hdr: 0.12, yaw: 0.2, px: 0.5, py: -0.8, fnx: 20, fny: -65, ffx: 31, ffy: -44, smile: 0, ear: 0.95 }),
  pouch: (t) => mk({ ...sit34, chk: 1, hdy: -83, eye: 1.02, smile: 0.1, fnx: 18, fny: -58 + S(t * 8) * 3, ffx: 32, ffy: -58 - S(t * 8) * 3, ear: 0.75 }),
  statue: () => mk({ ...sitF, hdy: -90, eye: 0.85, smile: 0.1, ear: 0.95, sniff: 0 }),
  float: (t) => mk({ ...sitF, hdr: S(t * 1.6) * 0.12, fnx: -28, fny: -64 - S(t * 2) * 5, ffx: 28, ffy: -64 + S(t * 2) * 5, bnx: -24, bny: 4, bfx: 21, bfy: 3 + S(t * 2.3) * 4, eye: 1.1, white: 0.2, mouth: 0.1, ear: 1, rot: S(t * 1.1) * 0.12 }),
  wave: (t) => mk({ ...sitF, hdr: 0.06, fnx: -30, fny: -80 + S(t * 9) * 5, ffx: 12, ffy: -48, smile: 0.8, mouth: 0.1, ear: 0.95 }),
  // frenazo: las manos por delante, el peso atrás
  brake: (t) => mk({ ...low, hx: -27, hy: -33, by: -34, cx: 17, cy: -39, hdx: 40, hdy: -57, hdr: -0.12, fnx: 41, ffx: 48, bnx: -20, bfx: -11, ear: 0.3, eye: 1.08, rot: -0.07 + S(t * 26) * 0.01, sniff: 0 }),
  // agazapado antes de saltar o de subirse a algo
  crouch: (t) => mk({ ...low, hx: -26, hy: -32, hr: 34, by: -30, br: 32, cx: 17, cy: -28, hdx: 41, hdy: -40 + S(t * 7) * 0.6, hdr: -0.1, pitch: 0.2, ear: 0.95, eye: 1.06, py: -0.4, bnx: -19, bfx: -11, fnx: 26, ffx: 33, sniff: 0.8 }),
  // manos en un borde alto, probando a subir
  pullup: (t) => { const k = Math.max(0, S(t * 5)); return mk({ hx: -9, hy: -36 - k * 5, hr: 36, bx: 3, by: -52 - k * 5, br: 32, cx: 14, cy: -72 - k * 6, cr: 27, hdx: 28, hdy: -99 - k * 6, hdr: -0.16, pitch: 0.35, yaw: 0.62, front: 0.3, bnx: -9 + S(t * 15) * 4 * k, bny: -k * 9, bfx: 6 - S(t * 15) * 4 * k, bfy: -k * 6, fnx: 50, fny: -66, ffx: 54, ffy: -73, arms: 1, ear: 0.6, eye: 1.05, brow: 0.3, sniff: 0.3 }); },
  // tropezón: el morro baja y las manos llegan tarde
  trip: (t) => { const k = clamp(t * 6), r = 1 - smooth(clamp((t - 0.42) * 3)); return mk({ ...low, hx: -26, hy: -41 - 5 * k * r, by: -37, cx: 22, cy: -33 + 5 * k * r, hdx: 48 + 5 * r, hdy: -46 + 20 * k * r, hdr: 0.36 * k * r, fnx: 26 - 14 * r, fny: -3 * r, ffx: 35 - 12 * r, bnx: -20, bfx: -12, bny: -7 * r * k, eye: 1.08, white: 0.25 * r, ear: 0.2 + 0.6 * (1 - r), rot: 0.12 * k * r, sniff: 0 }); },
  // de puntillas mirando algo fijamente
  peer: (t) => mk({ ...low, hx: -28, cx: 24, cy: -36, hdx: 54 + S(t * 1.3) * 1.5, hdy: -50, hdr: -0.02 + S(t * 0.9) * 0.05, ear: 1.1, eye: 1.12, px: 0.5, sniff: 1.4, fnx: 34, fny: -10 + S(t * 1.1) * 1.2, ffx: 37 }),
};
function lerpN(a, b, t) { return a + (b - a) * t; }
