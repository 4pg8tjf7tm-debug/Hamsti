// Todos los números de equilibrio en un único sitio
export const H = 3600e3, DAY = 24 * H, MIN = 60e3;
export const CFG = {
  lockMs: 24 * H,             // bloqueo de sorteo
  adMs: 15000,                // duración del anuncio simulado
  startCoins: 120,
  // todo anuncio completado paga lo mismo, sea cual sea su otra función. perDay limita los voluntarios (Infinity = sin tope)
  ads: { coins: 20, perDay: Infinity },
  // canasta de baloncesto: monedas por canasta válida y distancia mínima de tiro (unidades de la jaula)
  basket: { coins: 1, minDist: 330, assist: 0.9, power: 0.2, assistR: 60 }, // assist: cuánto se corrige un tiro que ya iba casi bien (0 = nada); power: margen de fuerza que perdona
  // anuncios de recuperación = días completos vividos (mínimo 1). Ajustable sin perder progreso.
  recovery: { perDay: 1, min: 1, max: Infinity, freePerDay: 0 },
  // recompensa por 24 h de supervivencia
  // share: con varios hámsteres cada uno cobra lo suyo, pero un poco menos, para que ampliar compense sin dispararse
  reward: { base: 30, bonus: 120, share: [1, 0.8, 0.68, 0.6, 0.54], w: { food: 0.3, water: 0.3, joy: 0.25, care: 0.15 }, lo: 0.25, hi: 0.95 },
  // necesidades por hora
  need: { food: 3.3, water: 4, awake: 4.6, sleep: 13, clean: 0.95, foodGain: 1.6, waterGain: 2.4 },
  // riesgo por día. base: percances absurdos aunque esté bien cuidado; live: extra mientras le miras (que pase cuando puedes verlo)
  // y strain: lo que añade el descuido acumulado. calm: tras adoptar hay un rato de tregua.
  risk: { base: 0.025, live: 0.9, strainK: 0.42, strainRef: 60, strainP: 1.5, graceMs: 12 * MIN, act: { wheel: 1.8, skate: 6, high: 1.5, play: 1.6, dig: 1.3, sleep: 0.5 } },
  // primeros minutos de la primera partida: puede ocurrir algo gordo. Nunca está garantizado, ni que ocurra ni cómo acaba
  debut: { from: 70e3, to: 290e3, chance: 0.45, fatal: 0.36 },
  offlineStep: 5 * MIN, offlineStepLong: 15 * MIN,
};
export const NEEDS = {
  food: { name: 'Hambre', icon: 'bowl', good: 'Saciado', bad: 'Hambriento', color: '#ff9340' },
  water: { name: 'Sed', icon: 'drop', good: 'Hidratado', bad: 'Sediento', color: '#4fb4e6' },
  joy: { name: 'Felicidad', icon: 'heart', good: 'Feliz', bad: 'Aburrido', color: '#ff6f91' },
  energy: { name: 'Energía', icon: 'bolt', good: 'Descansado', bad: 'Agotado', color: '#ffc531' },
  clean: { name: 'Higiene', icon: 'sparkle', good: 'Reluciente', bad: 'Sucio', color: '#6fcf97' },
  comfort: { name: 'Comodidad', icon: 'house', good: 'Cómodo', bad: 'Incómodo', color: '#c08be8' },
  calm: { name: 'Calma', icon: 'leaf', good: 'Tranquilo', bad: 'Estresado', color: '#79c7b4' },
  health: { name: 'Salud', icon: 'plus', good: 'Como un roble', bad: 'Débil', color: '#e8556a' },
  trust: { name: 'Confianza', icon: 'paw', good: 'Te adora', bad: 'Te vigila', color: '#e0935a' },
};
