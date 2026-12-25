// Reloj del juego. Protege contra retrocesos de hora y permite adelantar el tiempo solo en modo desarrollador.
let offset = 0; let floorT = 0; let perf0 = null, date0 = 0;
export const clock = {
  /** instante actual en ms; nunca retrocede respecto a lo último guardado */
  now() { const t = Date.now() + offset; if (t > floorT) return t; return floorT; },
  date() { return new Date(this.now()); },
  setOffset(ms) { offset = ms; }, get offset() { return offset; },
  setFloor(ms) { floorT = ms || 0; },
  /** salto anómalo de la hora del sistema durante la sesión (ms) */
  drift() { if (typeof performance === 'undefined') return 0; if (perf0 === null) { perf0 = performance.now(); date0 = Date.now(); return 0; } const d = Date.now() - date0 - (performance.now() - perf0); perf0 = performance.now(); date0 = Date.now(); return d; },
};
