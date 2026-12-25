// Forma física de cada objeto, ajustada a su dibujo. Mismo origen que el arte: centro de la base (suelo) o centro del cuerpo (sueltos y pared).
// parts: piezas sólidas · surf: superficie que se puede pisar · door/tube/ring: por dónde y cómo se entra · basin: recipiente con contenido real
// dz: medio fondo del objeto, en el eje de profundidad (0 cristal … 1 pared)
import { ITEM } from './items.js';
const box = (x, y, w, h, a = 0) => ({ k: 'box', x, y, w, h, a }), poly = (...p) => ({ k: 'poly', p }), chain = (...p) => ({ k: 'chain', p }), circ = (x, y, r) => ({ k: 'c', x, y, r });
const arc = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
const PI = Math.PI;
/** recipiente: fondo grueso y dos paredes inclinadas */
const basin = (top, half, floor, low, bottom, n, t = 7) => ({ parts: [poly([-low, floor], [low, floor], [low * 0.94, bottom], [-low * 0.94, bottom]), poly([-half, top], [-half + t, top], [-low + 4, floor + 2], [-low, bottom]), poly([half, top], [half - t, top], [low - 4, floor + 2], [low, bottom])], basin: { top, half: half - t, floor, low: low - 2, n } });
/** casa hueca: silueta exterior como cáscara; la puerta está en el frente */
const shell = (pts, door, o = {}) => ({ parts: [chain(...pts)], door, dz: 0.13, surf: { hw: door.w / 2 + 40, h: 4 }, single: true, roof: true, ...o });
/** rueda: medidas del dibujo (props.wheel) */
const wheel = (w) => { const R = w / 2 - 6, cy = -R - 22; return { parts: [chain(...arc(0, cy, R, R, 0, 2 * PI, 22)), box(0, -8, R * 1.84, 14), poly([-R * 0.74, -4], [-R * 0.56, -4], [-6, cy + R * 0.5], [-26, cy + R * 0.5]), poly([R * 0.74, -4], [R * 0.56, -4], [6, cy + R * 0.5], [26, cy + R * 0.5])], ring: { cy, R: R - 17 }, dz: 0.09, single: true }; };
/** tubo tumbado abierto por los lados; `w` y `h` del catálogo */
const tube = (w, h) => { const R = h * 0.47, y0 = -h * 0.5; return { parts: [box(0, y0 - R + 4, w - 8, 9), box(0, y0 + R - 3, w - 8, 9)], tube: { w, R: R - 9, y0, floor: -(y0 + R - 9) }, dz: 0.1, surf: { hw: w / 2 - 6, h: -(y0 + R - 9), e: 34 }, single: true, roof: true }; };
const hull = (w, h, o = {}) => ({ parts: [box(0, -h / 2, w, h)], ...o });

/** perfiles de lo que se recorre por encima o por dentro: altura del suelo según la distancia al centro */
const cosH = (w, h, b) => (x) => b + h * Math.cos((PI * Math.max(-w / 2, Math.min(w / 2, x))) / w) ** 2;
const stairs = (...q) => (x) => { const d = Math.abs(x); let y = 0; for (const [e, h] of q) { const k = Math.max(0, Math.min(1, (e + 8 - d) / 16)); y = Math.max(y, h * k * k * (3 - 2 * k)); } return y; };
export const PROFILE = { bridge: cosH(430, 84, 16), arc: cosH(520, 82, 12), tower: stairs([46, 154], [106, 104], [158, 54]) };
const strip = (w, f, off, n = 16) => chain(...Array.from({ length: n + 1 }, (_, i) => { const x = -w / 2 + (w * i) / n; return [x, -f(x) - off]; }));
/** ¿qué zona alrededor del objeto atrae en profundidad a una pelota lanzada o arrastrada? [x0, x1, y0, y1] */
export const SHAPE = {
  hoop: { parts: [{ ...box(-61, -17, 112, 34) }, box(-73, -250, 17, 440), { ...poly([-52, -484], [-36, -492], [-36, -308], [-52, -300]), o: { restitution: 0.5, friction: 0.3 }, tag: 'board' }, { ...circ(-36, -330, 5), tag: 'rim' }, { ...circ(96, -330, 5), tag: 'rim' }], dz: 0.09, lim: 0.03, mag: [-190, 260, -760, -190], bw: 66 },
  track: { parts: [box(-223, -221, 16, 440), box(223, -290, 16, 260), poly([-214, -380], [105, -330], [105, -316], [-214, -366]), poly([-105, -185], [214, -235], [214, -221], [-105, -171]), poly([-214, -85], [214, -20], [214, -4], [-214, -4])], dz: 0.09, lim: 0.03, mag: [-240, 240, -760, -10], exit: [150, 330, -80, 20] },
  tramp: { parts: [{ ...box(0, -50, 176, 12), o: { restitution: 0.93, friction: 0.5 }, tag: 'mat' }, box(-84, -24, 10, 46), box(84, -24, 10, 46)], surf: { hw: 84, h: 56, e: 24 }, dz: 0.09, single: true, lim: 0.06, mag: [-110, 110, -760, -40] },
  fan: hull(90, 224), button: { parts: [box(0, -20, 124, 40), box(0, -58, 70, 30)], dz: 0.05, single: true }, drum: { parts: [{ ...poly([-70, -92], [70, -92], [52, 0], [-52, 0]), o: { restitution: 0.6 } }], dz: 0.07, single: true }, launcher: { parts: [poly([-78, 0], [-74, -72], [-10, -72], [38, 0])], dz: 0.08 }, lever: hull(140, 156, { single: true }), tv: { parts: [box(0, -106, 232, 168)], dz: 0.06, seats: 3 },
  bridge: { parts: [strip(408, PROFILE.bridge, 0), strip(408, PROFILE.bridge, -16)], surf: { hw: 204, h: 20, e: 24, f: PROFILE.bridge }, dz: 0.09, single: true }, tower: { parts: [box(0, -75, 88, 150), box(-74, -50, 62, 100), box(74, -50, 62, 100), box(-128, -25, 58, 50), box(128, -25, 58, 50)], surf: { hw: 166, h: 20, e: 6, f: PROFILE.tower }, dz: 0.08, single: true }, grass: { parts: [], soft: true, dz: 0.07 },
  tunnel_arc: { parts: [strip(500, PROFILE.arc, 144), strip(500, PROFILE.arc, -9)], tube: { w: 500, R: 65, y0: -77, floor: 12 }, surf: { hw: 250, h: 12, e: 34, f: PROFILE.arc }, dz: 0.1, single: true, roof: true }, tunnel_tri: { ...tube(460, 196), front: { x: 0, w: 164 }, seats: 2 },
  punch: { hang: true, parts: [circ(0, 0, 42)], m: 0.5, dz: 0.06, single: true }, swing: { hang: true, parts: [box(0, 0, 168, 18)], m: 0.5, dz: 0.07, single: true }, chimes: { hang: true, parts: [box(0, 0, 76, 90)], m: 0.35, dz: 0.05 },
  house_pumpkin: shell([[-110, 0], [-168, -56], [-178, -124], [-142, -194], [-60, -228], [60, -228], [142, -194], [178, -124], [168, -56], [110, 0]], { x: 0, w: 170, h: 148 }), house_camper: shell([[-168, 0], [-174, -150], [-152, -206], [-96, -224], [104, -224], [158, -204], [176, -120], [170, 0]], { x: -6, w: 168, h: 146 }), house_tree: shell([[-160, 0], [-118, -60], [-110, -160], [-110, -260], [-98, -330], [66, -346], [106, -260], [108, -160], [118, -60], [164, 0]], { x: 0, w: 166, h: 148 }),
  wheel_turbo: wheel(360), wheel_vinyl: { parts: [box(0, -42, 356, 70), poly([-158, -96], [-110, -120], [110, -120], [158, -96], [110, -76], [-110, -76])], disc: { h: 104, r: 132 }, dz: 0.11, single: true }, bowl_boat: { ...basin(-60, 124, -20, 104, 0, 70, 6), dz: 0.075, seats: 2 },

  bowl_basic: { ...basin(-19, 75, 9, 47, 27, 42), dz: 0.06, seats: 2 }, bowl_ceramic: { ...basin(-22, 85, 10, 53, 30, 50), dz: 0.065, seats: 2 },
  bowl_log: { ...basin(-57, 92, -18, 82, 0, 60, 6), dz: 0.075, seats: 2 }, bowl_royal: { ...basin(-107, 85, -62, 46, -34, 46), dz: 0.06, seats: 2 },
  wheel_basic: wheel(320), wheel_cork: wheel(330), wheel_rainbow: wheel(335), wheel_neon: wheel(340),
  wheel_ufo: { parts: [poly([-184, -92], [-120, -124], [120, -124], [184, -92], [120, -60], [-120, -60]), poly([-26, -62], [26, -62], [90, 0], [-90, 0])], disc: { h: 112, r: 132 }, dz: 0.11, single: true },
  tunnel_card: tube(330, 180), tunnel_log: tube(380, 200), tunnel_color: tube(460, 190), tunnel_cheese: tube(340, 230), tunnel_train: tube(480, 205),
  house_card: shell([[-145, 0], [-145, -190], [-171, -224], [-30, -228], [-14, -192], [14, -192], [30, -228], [171, -224], [145, -190], [145, 0]], { x: 20, w: 176, h: 146 }),
  house_wood: shell([[-145, 0], [-145, -178], [-175, -204], [0, -308], [175, -204], [145, -178], [145, 0]], { x: 0, w: 176, h: 150 }),
  house_mushroom: shell([[-106, 0], [-110, -60], [-94, -156], [-166, -168], [-160, -236], [-112, -296], [0, -330], [112, -296], [160, -236], [166, -168], [94, -156], [110, -60], [106, 0]], { x: 0, w: 168, h: 146 }),
  house_igloo: shell([[-160, 0], [-154, -76], [-122, -150], [-70, -198], [0, -218], [70, -198], [122, -150], [154, -76], [160, 0]], { x: 30, w: 178, h: 144 }),
  house_teapot: shell([[-98, 0], [-138, -56], [-136, -126], [-92, -188], [-70, -204], [-52, -232], [0, -262], [52, -232], [70, -204], [92, -188], [136, -126], [138, -56], [98, 0]], { x: 0, w: 172, h: 142 }),
  house_castle: shell([[-188, 0], [-188, -286], [-200, -288], [-150, -396], [-100, -288], [-112, -240], [112, -240], [100, -288], [150, -396], [200, -288], [188, -286], [188, 0]], { x: 0, w: 170, h: 148 }),
  house_ship: shell([[-160, 0], [-118, -100], [-116, -200], [-80, -320], [0, -424], [80, -320], [116, -200], [118, -100], [160, 0]], { x: 0, w: 168, h: 146 }),
  sandbath: { parts: [poly([-92, 0], [92, 0], [104, -26], [-104, -26]), poly([-128, -66], [-120, -66], [-96, -20], [-100, -4]), poly([128, -66], [120, -66], [96, -20], [100, -4])], surf: { hw: 104, h: 50, e: 26 }, dz: 0.075, single: true },
  rocks: { parts: [poly([-115, 0], [-110, -34], [-84, -46], [-60, -46], [-58, 0]), poly([-60, 0], [-56, -56], [-28, -82], [28, -82], [56, -56], [60, 0]), poly([60, 0], [60, -54], [92, -50], [112, -30], [116, 0])], surf: { hw: 52, h: 78, e: 46 }, dz: 0.08, single: true },
  forage: { parts: [], surf: { hw: 134, h: 16, e: 16 }, dz: 0.08, open: true }, seesaw: { parts: [poly([-34, 0], [34, 0], [6, -46], [-6, -46])], plank: { half: 158, y: -56 }, dz: 0.06, single: true },
  chew: hull(120, 76), puzzle: hull(256, 66, { single: true }), mirror: hull(120, 240, { single: true }), music: hull(140, 120), fountain: { parts: [box(0, -20, 180, 40), box(0, -80, 100, 90)], dz: 0.08 },
  auto_feeder: hull(128, 300), auto_water: hull(120, 240), purifier: hull(110, 196), thermo: hull(170, 180), sack: hull(150, 134), tank: hull(130, 220), broomkit: { parts: [box(0, -30, 90, 60)] },
  fern: { parts: [], soft: true, dz: 0.05 }, flowers: { parts: [], soft: true, dz: 0.05 }, mushrooms: hull(110, 60), gnome: hull(74, 150), crystals: hull(120, 90), cactus: hull(64, 140, { single: true }),
  skate: { parts: [box(0, -6, 160, 16), circ(-52, 14, 12), circ(52, 14, 12)], dz: 0.05, single: true },
};
const DEP = { refugio: 0.13, rueda: 0.09, tunel: 0.1, juguete: 0.05, peluche: 0.055, comedero: 0.065, auto: 0.09, capacidad: 0.08 };
/** forma completa de un objeto; los sueltos sin ficha propia salen de su círculo o su caja */
const cache = {};
export function shapeOf(id) {
  if (cache[id]) return cache[id]; const d = ITEM[id], q = d.phys, s = { ...(SHAPE[id] || {}) };
  if (!s.parts) s.parts = q ? (q.s === 'c' ? [circ(0, 0, q.r)] : [box(0, 0, q.w, q.h)]) : d.mount === 'floor' ? [box(0, -d.h * 0.4, d.w * 0.7, d.h * 0.8)] : []; s.dz ??= DEP[d.cat] || 0.07;
  if (d.mount === 'loose' && d.uniq !== 'bowl' && s.single === undefined) s.single = true; s.round = q?.s === 'c'; s.r = q?.r || (s.hang ? Math.max(...s.parts.map((p) => p.r || Math.max(p.w, p.h) / 2)) : Math.max(d.w, d.h) / 2);
  let lo = 0; for (const p of s.parts) lo = Math.max(lo, p.k === 'box' ? p.y + p.h / 2 : p.k === 'c' ? p.y + p.r : Math.max(...p.p.map((v) => v[1]))); s.lo = lo; s.base = s.bw || (s.door || s.ring || s.tube ? 0.44 : 0.38) * d.w; return (cache[id] = s);
}
export const chainArc = arc;
