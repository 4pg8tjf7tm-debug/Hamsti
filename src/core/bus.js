// Bus de eventos mínimo: desacopla simulación, interfaz y sonido
const map = new Map();
export const on = (ev, fn) => { if (!map.has(ev)) map.set(ev, new Set()); map.get(ev).add(fn); return () => map.get(ev).delete(fn); };
export const emit = (ev, data) => { const s = map.get(ev); if (s) for (const fn of [...s]) { try { fn(data); } catch (e) { console.error('[bus]', ev, e); } } };
