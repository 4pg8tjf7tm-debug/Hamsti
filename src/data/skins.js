// Las 50 apariencias. Para añadir otra basta con una entrada nueva y ajustar `w`.
// w = peso en partes por 100 000 (la suma de los 50 es 100 000 = 100 %).
export const RARITIES = {
  comun: { name: 'Común', color: '#9c7a5b', glow: '#ffe2b8', order: 0, total: 55 },
  poco: { name: 'Poco común', color: '#3f9b57', glow: '#b8f5b0', order: 1, total: 28 },
  raro: { name: 'Raro', color: '#2f7fd6', glow: '#a5d8ff', order: 2, total: 12 },
  epico: { name: 'Épico', color: '#8b46d8', glow: '#dcb2ff', order: 3, total: 4 },
  legendario: { name: 'Legendario', color: '#e08a00', glow: '#ffe27a', order: 4, total: 0.9 },
  mitico: { name: 'Mítico', color: '#e0367f', glow: '#ffb7e6', order: 5, total: 0.1 },
};

const D = { // valores por defecto
  line: '#581201', belly: '#fde5ce', mask: '#fde5ce', earIn: '#fcaba2', paw: '#fca99f', nose: '#fc6e65', blush: '#f98f86', eye: '#3a1208', white: '#fff3ea',
  size: 1, len: 1, fat: 1, head: 1, ear: 1, earT: 'round', eyeS: 1, pupil: 0.8, muz: 1, cheek: 1, fur: 0.25, curl: 0, tuft: 'logo', tail: 'stub', maskT: 'm', bellyA: 1, blushA: 0.6, pat: [], fx: [],
};
const S = (id, name, rarity, w, desc, o) => ({ ...D, id, name, rarity, w, desc, ...o });
const C = 'comun', P = 'poco', R = 'raro', E = 'epico';

export const SKINS = [
  // ---------- COMUNES (25) · 2,2 % cada uno ----------
  S('dorado', 'Dorado clásico', C, 2200, 'El de toda la vida. Mira de reojo como si le debieras dinero.', { base: '#fd8732', pupil: 0.55 }),
  S('canela', 'Canela tostada', C, 2200, 'Huele a bizcocho, o eso cree él.', { base: '#c9692f', belly: '#f6dcc0', mask: '#f6dcc0', ear: 0.95, fat: 1.06, tuft: 'none' }),
  S('vainilla', 'Crema de vainilla', C, 2200, 'Suave por fuera, terco por dentro.', { base: '#f7dca4', belly: '#fff6e2', mask: '#fff6e2', earIn: '#ffc0b0', fur: 0.45, tuft: 'bangs', eyeS: 1.05 }),
  S('azabache', 'Azabache', C, 2200, 'De noche solo se le ven los dientes.', { base: '#3f3336', belly: '#6b5a5a', mask: '#6b5a5a', maskT: 'muzzle', earIn: '#b98080', line: '#1f0f0d', nose: '#e08a86', paw: '#e8a59d', blushA: 0.35, tuft: 'none' }),
  S('algodon', 'Copo de algodón', C, 2200, 'Una nube con patas y opiniones.', { base: '#fdf6ee', belly: '#ffffff', mask: '#ffffff', fur: 0.6, tuft: 'bangs', fat: 1.08, line: '#6b3a2a', blushA: 0.8 }),
  S('ceniza', 'Gris ceniza', C, 2200, 'Discreto, elegante y con cara de lunes.', { base: '#a3a0a3', belly: '#ece8e6', mask: '#ece8e6', ear: 1.08, line: '#3c2a2c', eyeS: 0.95 }),
  S('chocolate', 'Chocolate con leche', C, 2200, 'No se derrite, pero casi.', { base: '#7d4526', belly: '#e2b98f', mask: '#e2b98f', len: 1.05, head: 0.98 }),
  S('banda', 'Banda blanca', C, 2200, 'Lleva faja y la luce con orgullo.', { base: '#ef8a35', pat: [{ t: 'band', c: '#fff7ec', x: 0.0, w: 0.34 }], tuft: 'none' }),
  S('ruso', 'Enano ruso', C, 2200, 'Pequeño, redondo y muy ocupado.', { base: '#8f8781', belly: '#fbf6f0', mask: '#fbf6f0', size: 0.84, fat: 1.14, len: 0.88, head: 1.06, ear: 0.78, pupil: 0.92, tuft: 'none', fur: 0.4, line: '#40281f', pat: [{ t: 'dorsal', c: '#4a403c', w: 0.13 }] }),
  S('perla', 'Perla', C, 2200, 'Blanco con pizcas de pimienta.', { base: '#efe9e4', belly: '#ffffff', mask: '#ffffff', size: 0.85, fat: 1.1, ear: 0.8, pupil: 0.92, tuft: 'none', line: '#55403a', pat: [{ t: 'ticking', c: '#6c6361', n: 34 }] }),
  S('robo', 'Roborovski', C, 2200, 'El más pequeño y el más rápido. Cejas incluidas.', { base: '#d99b58', belly: '#fff8ee', mask: '#fff8ee', size: 0.74, fat: 1.05, len: 0.85, head: 1.12, ear: 0.92, pupil: 0.94, eyeS: 1.1, tuft: 'none', maskT: 'brows' }),
  S('chino', 'Chino alargado', C, 2200, 'Estilizado y con cola de verdad.', { base: '#8c7355', belly: '#efe3d0', mask: '#efe3d0', size: 0.92, len: 1.28, fat: 0.82, head: 0.92, ear: 1.05, tail: 'long', tuft: 'none', fur: 0.1, pat: [{ t: 'dorsal', c: '#463426', w: 0.1 }] }),
  S('miel', 'Miel silvestre', C, 2200, 'Dulce hasta que le quitas la pipa.', { base: '#f0a732', belly: '#fff0cd', mask: '#fff0cd', fat: 1.08, cheek: 1.15 }),
  S('avellana', 'Avellana', C, 2200, 'Guarda secretos y también avellanas.', { base: '#a87042', belly: '#f1d9b9', mask: '#f1d9b9', pat: [{ t: 'cap', c: '#7c4b27' }], tuft: 'none' }),
  S('rubi', 'Marfil ojos de rubí', C, 2200, 'Mirada intensa, corazón blando.', { base: '#f8eadb', belly: '#fffaf3', mask: '#fffaf3', eye: '#a5182c', nose: '#f58a90', line: '#7a3a30', fur: 0.4, tuft: 'none', eyeS: 1.08 }),
  S('topo', 'Topo de terciopelo', C, 2200, 'Tan suave que resbala.', { base: '#6d6470', belly: '#8d8490', mask: '#8d8490', maskT: 'muzzle', ear: 0.82, eyeS: 0.86, muz: 1.12, line: '#2b1d28', fur: 0.08, tuft: 'none' }),
  S('manchado', 'Caramelo manchado', C, 2200, 'Alguien no terminó de pintarlo.', { base: '#fff2e0', belly: '#ffffff', mask: '#ffffff', pat: [{ t: 'patches', c: '#ef8b3d', seed: 4, n: 6 }], line: '#6a2a12' }),
  S('vaca', 'Vaquita', C, 2200, 'No da leche. No insistas.', { base: '#fdf9f4', belly: '#ffffff', mask: '#ffffff', nose: '#f59aa4', pat: [{ t: 'patches', c: '#3a2c2c', seed: 11, n: 5, big: 1 }], line: '#331b18', tuft: 'none', fat: 1.1 }),
  S('humo', 'Humo', C, 2200, 'Aparece y desaparece sin avisar.', { base: '#7f8390', belly: '#f3f1f0', mask: '#f3f1f0', fur: 0.65, tuft: 'bangs', line: '#30242c' }),
  S('galleta', 'Galleta con pepitas', C, 2200, 'Peligrosamente parecido a la merienda.', { base: '#dfa660', belly: '#f8e0b8', mask: '#f8e0b8', pat: [{ t: 'chips', c: '#5f3219', n: 11 }], fat: 1.12, tuft: 'none' }),
  S('trigo', 'Trigueño', C, 2200, 'Criado en el campo, o eso cuenta.', { base: '#d7b173', belly: '#fbeed2', mask: '#fbeed2', ear: 1.12, len: 1.08, muz: 0.92 }),
  S('capuchino', 'Capuchino', C, 2200, 'Con mucha espuma y poca paciencia.', { base: '#8a5a3b', belly: '#fff3e2', mask: '#fff3e2', maskT: 'full', tuft: 'none', pat: [{ t: 'socks', c: '#fff3e2' }] }),
  S('melocoton', 'Melocotón', C, 2200, 'Mofletes de campeonato.', { base: '#ffb185', belly: '#fff0e2', mask: '#fff0e2', cheek: 1.25, blushA: 0.95, fur: 0.35 }),
  S('castor', 'Castorcillo', C, 2200, 'Tiene planos para una presa. Muchos planos.', { base: '#5f3d2a', belly: '#b98a62', mask: '#b98a62', ear: 0.7, muz: 1.2, size: 1.08, fat: 1.12, fur: 0.4, tail: 'paddle', tuft: 'none', line: '#2c130a' }),
  S('duna', 'Arena del desierto', C, 2200, 'Lleva el sol en el lomo.', { base: '#e6bf92', belly: '#fffaf0', mask: '#fffaf0', size: 0.9, ear: 1.2, earT: 'tall', eyeS: 1.12, pupil: 0.9, tuft: 'none', pat: [{ t: 'saddle', c: '#c99460' }] }),

  // ---------- POCO COMUNES (13) · 28 % ----------
  S('dalmata', 'Dálmata', P, 2160, 'Ciento una manchas. Las ha contado.', { base: '#ffffff', belly: '#ffffff', mask: '#ffffff', pat: [{ t: 'spots', c: '#2e2428', n: 20 }], line: '#2f1a1a', ear: 1.1, earC: '#2e2428', tuft: 'none' }),
  S('carey', 'Carey', P, 2160, 'Tres colores y ninguna simetría.', { base: '#f3a04a', belly: '#fff3e2', mask: '#fff3e2', pat: [{ t: 'patches', c: '#4b2c22', seed: 21, n: 6 }, { t: 'patches', c: '#fff3e2', seed: 33, n: 4 }], fur: 0.45 }),
  S('angora', 'Angora dorado', P, 2160, 'Necesita su propio peluquero.', { base: '#f3b25c', belly: '#fff2da', mask: '#fff2da', fur: 1, tuft: 'angora', fat: 1.08, tail: 'fluff' }),
  S('rex', 'Rex rizado', P, 2160, 'Permanente natural de fábrica.', { base: '#b98a6c', belly: '#f0ddcb', mask: '#f0ddcb', fur: 0.7, curl: 1, tuft: 'curls' }),
  S('esmoquin', 'Esmoquin', P, 2160, 'Siempre listo para una gala.', { base: '#33303c', belly: '#ffffff', mask: '#ffffff', pat: [{ t: 'socks', c: '#ffffff' }, { t: 'bowtie', c: '#d8344a' }], line: '#171018', earIn: '#e59a9a', tuft: 'slick' }),
  S('siames', 'Siamés', P, 2150, 'Ojos azules, juicio constante.', { base: '#f4e6d2', belly: '#fffaf0', mask: '#6a4a3c', maskT: 'siamese', earC: '#5b3d32', earIn: '#a87a70', eye: '#1f6fbf', pat: [{ t: 'socks', c: '#6a4a3c' }], nose: '#5a342c', blushA: 0.25, tuft: 'none', ear: 1.12, line: '#3a1d14' }),
  S('zorrito', 'Zorrito', P, 2150, 'Un hámster con complejo de zorro. O al revés.', { base: '#e8611f', belly: '#fff6ea', mask: '#fff6ea', maskT: 'fox', ear: 1.15, earT: 'pointy', earTip: '#3a1c14', tail: 'fox', pat: [{ t: 'socks', c: '#3a1c14' }], muz: 0.9, fur: 0.55 }),
  S('tigre', 'Tigre de salón', P, 2150, 'Fiero hasta que oye la bolsa de comida.', { base: '#f79a2e', belly: '#fff7ea', mask: '#fff7ea', pat: [{ t: 'tiger', c: '#40200f' }], tail: 'tiger', tuft: 'none', ear: 0.95 }),
  S('lavanda', 'Lavanda', P, 2150, 'Relaja solo con mirarlo.', { base: '#bfa6de', belly: '#f8f0ff', mask: '#f8f0ff', earIn: '#f7b6d0', nose: '#e8739c', line: '#4a2857', fur: 0.5, tuft: 'bangs', blushA: 0.8 }),
  S('mapache', 'Antifaz', P, 2150, 'No ha robado nada. Que se sepa.', { base: '#8d8a88', belly: '#ece6df', mask: '#f7f3ee', maskT: 'bandit', maskC2: '#35292a', tail: 'rings', line: '#2a191a', ear: 1.02, fur: 0.55, tuft: 'none' }),
  S('abejorro', 'Abejorro', P, 2150, 'Zumba bajito cuando está contento.', { base: '#ffc928', belly: '#fff2c2', mask: '#fff2c2', pat: [{ t: 'bee', c: '#3b2418' }], tuft: 'antennae', line: '#3a1a0c', fat: 1.15, len: 0.95, fx: ['wings'] }),
  S('skinny', 'Pelón', P, 2150, 'Sin pelo y sin complejos.', { base: '#f7b7a3', belly: '#fccbb9', mask: '#fccbb9', maskT: 'muzzle', fur: 0, tuft: 'none', ear: 1.35, eyeS: 1.05, fat: 0.96, pat: [{ t: 'wrinkles', c: '#c9786a' }], line: '#8a3a30' }),
  S('azulruso', 'Azul imperial', P, 2150, 'Descendiente de zares. No tiene pruebas.', { base: '#6f8bb0', belly: '#e9f1fb', mask: '#e9f1fb', line: '#1e2c4a', eye: '#c97a12', earIn: '#e8a9b4', fur: 0.55, tuft: 'slick', pat: [{ t: 'sheen', c: '#c8dcf5' }] }),

  // ---------- RAROS (7) · 12 % ----------
  S('pandarojo', 'Panda rojo', R, 1750, 'Peluche oficial de sí mismo.', { base: '#c5431c', belly: '#2f1712', bellyA: 1, mask: '#fff5e8', maskT: 'redpanda', earIn: '#fff1e0', ear: 1.25, earT: 'pointy', tail: 'redpanda', pat: [{ t: 'socks', c: '#2f1712' }], fur: 0.75, line: '#35100a', tuft: 'none' }),
  S('fresa', 'Fresa silvestre', R, 1750, 'Madura en su punto. No morder.', { base: '#f0394d', belly: '#ffd9d6', mask: '#ffe9e2', pat: [{ t: 'seeds', c: '#ffe07a', n: 22 }], tuft: 'leaf', tuftC: '#4fae4b', earIn: '#ffc2c2', nose: '#c2203a', line: '#6b0f1c', paw: '#ffc0b8', fat: 1.12 }),
  S('menta', 'Menta con chocolate', R, 1700, 'Fresco, cremoso y con virutas.', { base: '#8fe0c3', belly: '#f3fff9', mask: '#f3fff9', pat: [{ t: 'chips', c: '#4b2a1c', n: 16 }, { t: 'drip', c: '#5a3220' }], tuft: 'swirl', tuftC: '#c5f5e2', line: '#1f4a3e', earIn: '#ffb9b9', nose: '#e8707a', tail: 'swirl' }),
  S('tormenta', 'Nube de tormenta', R, 1700, 'A veces truena. Suele ser el estómago.', { base: '#8ea3c4', belly: '#eef4ff', mask: '#eef4ff', fur: 1, curl: 1, tuft: 'cloud', tuftC: '#dfe9fb', line: '#26304f', eye: '#e6b400', fat: 1.15, fx: ['spark'], earIn: '#c9b7e6' }),
  S('escarcha', 'Escarcha', R, 1700, 'Cruje un poquito al abrazarlo.', { base: '#a9e2f7', belly: '#f4fdff', mask: '#f4fdff', pat: [{ t: 'facets', c: '#ffffff' }], tuft: 'crystal', tuftC: '#d8f6ff', line: '#1d5170', eye: '#1b6fb5', nose: '#6fb4e6', earIn: '#cfeeff', paw: '#c4ecfb', blush: '#8fc6f5', fur: 0.45, fx: ['snow'], tail: 'crystal' }),
  S('koi', 'Koi sagrado', R, 1700, 'Trae suerte si le das pipas.', { base: '#fffaf4', belly: '#ffffff', mask: '#ffffff', pat: [{ t: 'koi', c: '#f0502a', c2: '#2a2530' }, { t: 'scales', c: '#f3c9a8' }], earT: 'fin', ear: 1.3, earC: '#ff8a5a', tail: 'fin', line: '#5c1b12', eye: '#4a2508', fx: ['shimmer'], tuft: 'none' }),
  S('vampiro', 'Conde Pelusa', R, 1700, 'Solo bebe zumo de tomate. Sin tomate.', { base: '#4a3566', belly: '#d9c6ee', mask: '#e9dcf7', maskT: 'widow', earT: 'bat', ear: 1.55, earIn: '#e0567f', eye: '#d21f3f', nose: '#c4365c', line: '#1c0d2b', tuft: 'slick', fx: ['fangs', 'cape'], blushA: 0.4, pupil: 0.7 }),

  // ---------- ÉPICOS (3) · 4 % ----------
  S('galaxia', 'Galaxia', E, 1400, 'Lleva dentro un pequeño universo. Y muchas pipas.', { base: '#2b1f6b', belly: '#6a4fd0', mask: '#a58bff', earIn: '#ff8fd8', eye: '#1a1050', white: '#120a3a', eyeGlow: '#8fe9ff', nose: '#ff7ac8', paw: '#c9a7ff', line: '#0d0630', pat: [{ t: 'galaxy' }], fur: 0.7, tuft: 'nebula', tail: 'comet', blush: '#ff7ad9', blushA: 0.7, pupil: 0.62, size: 1.04, fx: ['stars', 'orbit'] }),
  S('magma', 'Magma', E, 1300, 'Siempre tiene los pies calientes.', { base: '#3b2326', belly: '#ff8a1f', mask: '#5a3230', earIn: '#ff9a3c', eye: '#5a0d00', white: '#ffe26a', eyeGlow: '#ffb02e', nose: '#ff7a1c', paw: '#ff9b50', line: '#1a0606', pat: [{ t: 'lava' }], tuft: 'flame', tail: 'flame', fur: 0.35, blush: '#ff5a1c', blushA: 0.8, size: 1.08, fat: 1.08, fx: ['embers'] }),
  S('bosque', 'Espíritu del bosque', E, 1300, 'Donde pisa, brota algo.', { base: '#e9f3dc', belly: '#ffffff', mask: '#ffffff', earIn: '#ffc7d8', earT: 'leaf', earC: '#6fb765', ear: 1.25, eye: '#1f7a4a', nose: '#f08aa8', paw: '#ffd0d8', line: '#2f4a28', pat: [{ t: 'moss', c: '#8cc96e' }, { t: 'runes', c: '#5fd6a0' }], tuft: 'antlers', tail: 'leaf', fur: 0.85, blushA: 0.9, fx: ['petals', 'fireflies'] }),

  // ---------- LEGENDARIO (1) · 0,9 % ----------
  S('sol', 'Sol imperial', 'legendario', 900, 'Amanece cuando él lo decide.', { base: '#ffb81f', belly: '#fff5c9', mask: '#fff7d6', earIn: '#ff9d5c', eye: '#8a3a00', eyeGlow: '#fff2a0', nose: '#ff6a3c', paw: '#ffce7a', line: '#6e2a00', pat: [{ t: 'gold' }, { t: 'dorsal', c: '#ff8a1c' }], tuft: 'crown', tail: 'phoenix', earT: 'round', ear: 1.1, fur: 0.9, size: 1.08, blushA: 0.7, fx: ['halo', 'mane', 'sparkle', 'embers'] }),

  // ---------- MÍTICO (1) · 0,1 % ----------
  S('aurora', 'Aurora prisma', 'mitico', 100, 'Dicen que solo existe cuando alguien lo está mirando.', { base: '#e9defc', belly: '#ffffff', mask: '#ffffff', earIn: '#ffb8ee', eye: '#5a34d6', eyeGlow: '#ffffff', nose: '#ff7fd0', paw: '#ffd3f2', line: '#3a2a78', pat: [{ t: 'prism' }, { t: 'constellation' }], tuft: 'horn', tail: 'aurora', earT: 'pointy', ear: 1.3, fur: 1, size: 1.1, blush: '#ff8fe0', blushA: 0.9, eyeS: 1.12, fx: ['auroramane', 'featherwings', 'orbit', 'sparkle', 'rainbowtrail'] }),
];

export const SKIN = Object.fromEntries(SKINS.map((s) => [s.id, s]));
export const TOTAL_W = SKINS.reduce((a, s) => a + s.w, 0);
/** Probabilidad en % (excluyendo opcionalmente una apariencia bloqueada) */
export function chance(id, excluded = null) {
  if (id === excluded) return 0;
  const tot = excluded ? TOTAL_W - SKIN[excluded].w : TOTAL_W;
  return (SKIN[id].w / tot) * 100;
}
