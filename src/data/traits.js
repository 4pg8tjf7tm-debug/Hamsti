// Personalidad: 19 rasgos continuos independientes + preferencias. Las etiquetas se derivan de los valores.
import { clamp } from '../core/math.js';
export const TRAITS = {
  curiosity: ['Curiosidad', 'Va a lo suyo', 'Lo olfatea todo'], energy: ['Energía', 'Calmado', 'Inagotable'], brave: ['Valentía', 'Miedoso', 'Intrépido'],
  noise: ['Sensibilidad al ruido', 'Ni se inmuta', 'Oído finísimo'], trusting: ['Confianza natural', 'Desconfiado', 'Se fía de ti'], indep: ['Independencia', 'Pegajoso', 'Muy suyo'],
  hide: ['Tendencia a esconderse', 'A la vista', 'Siempre escondido'], adapt: ['Adaptabilidad', 'De costumbres', 'Se adapta a todo'], play: ['Interés por juguetes', 'Los ignora', 'Los adora'],
  dig: ['Gusto por excavar', 'Patas limpias', 'Minero nato'], run: ['Gusto por correr', 'Paseante', 'Maratoniano'], social: ['Sociabilidad', 'Reservado', 'Cariñoso'],
  patience: ['Paciencia', 'Impaciente', 'Zen'], routine: ['Constancia', 'Caótico', 'Como un reloj'], express: ['Expresividad', 'Cara de póquer', 'Actor de teatro'],
  explore: ['Exploración', 'Hogareño', 'Explorador'], habit: ['Acostumbrarse a lo nuevo', 'Le cuesta', 'Enseguida'], greedy: ['Glotonería', 'Come justo', 'Mofletes llenos'], silly: ['Travesura', 'Formalito', 'Trasto'],
};
export const RESTSPOTS = [['refugio', 'su casita'], ['rincon', 'un rincón mullido'], ['abierto', 'en mitad de todo'], ['alto', 'sitios altos']];
export const TASTES = { semilla: 'Semillas', verdura: 'Verdura', fruta: 'Fruta', proteina: 'Proteína' };
export function makeTraits(r = Math.random) {
  const t = {}; const bell = () => clamp((r() + r() + r()) / 3 * 1.5 - 0.25);
  for (const k in TRAITS) t[k] = +(r() < 0.35 ? r() : bell()).toFixed(3);
  t.chrono = +(r() * 2 - 1).toFixed(2); // desfase horario en horas
  t.rest = RESTSPOTS[Math.floor(r() * 10) < 6 ? 0 : 1 + Math.floor(r() * 3)][0];
  t.taste = {}; for (const k in TASTES) t.taste[k] = +(0.3 + r() * 0.7).toFixed(2);
  t.quirk = QUIRKS[Math.floor(r() * QUIRKS.length)].id;
  return t;
}
export const QUIRKS = [
  { id: 'stare', name: 'Se queda mirando a la nada muy concentrado' }, { id: 'hoard', name: 'Guarda pipas donde nadie las encontrará. Ni él' }, { id: 'backwards', name: 'A veces camina marcha atrás' },
  { id: 'dance', name: 'Baila cuando cree que no le ves' }, { id: 'sneeze', name: 'Estornuda y se asusta de su estornudo' }, { id: 'boss', name: 'Se comporta como si la jaula la pagara él' },
  { id: 'zoom', name: 'Le entran carreras repentinas a medianoche' }, { id: 'judge', name: 'Te juzga en silencio' }, { id: 'loaf', name: 'Adopta forma de pan sin previo aviso' }, { id: 'philos', name: 'Reflexiona profundamente antes de comer' },
];
const TAGS = [
  ['Curioso', (t) => t.curiosity], ['Dormilón', (t) => 1 - t.energy], ['Nervioso', (t) => (1 - t.brave) * 0.6 + t.noise * 0.5 - 0.05], ['Valiente', (t) => t.brave], ['Explorador', (t) => t.explore * 0.98],
  ['Tranquilo', (t) => t.patience * 0.6 + (1 - t.noise) * 0.4], ['Juguetón', (t) => t.play], ['Despistado', (t) => (1 - t.routine) * 0.95], ['Independiente', (t) => t.indep], ['Cariñoso', (t) => t.social],
  ['Minero', (t) => t.dig * 0.97], ['Maratoniano', (t) => t.run * 0.97], ['Teatral', (t) => t.express * 0.95], ['Glotón', (t) => t.greedy * 0.97], ['Trasto', (t) => t.silly * 0.97], ['Tímido', (t) => t.hide * 0.95], ['Metódico', (t) => t.routine * 0.95], ['Desconfiado', (t) => (1 - t.trusting) * 0.93],
];
const CLASH = [['Valiente', 'Nervioso'], ['Valiente', 'Tímido'], ['Despistado', 'Metódico'], ['Tranquilo', 'Nervioso'], ['Cariñoso', 'Independiente'], ['Cariñoso', 'Desconfiado'], ['Dormilón', 'Maratoniano']];
export function tagsOf(t, n = 3) {
  const out = []; for (const [name] of TAGS.map(([a, f]) => [a, f(t)]).sort((a, b) => b[1] - a[1])) { if (out.some((o) => CLASH.some((c) => c.includes(o) && c.includes(name)))) continue; out.push(name); if (out.length >= n) break; } return out;
}
