// Puente con el sitio donde se aloja el juego. En una web normal no hace nada: devuelve «no aplica».
// Alojado en claude.ai usa sus permisos (se piden una vez) y una copia privada de la partida en la cuenta.
const use = typeof window !== 'undefined' && typeof window.claude?.use === 'function' ? (n) => window.claude.use(n) : null;
const lim = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise((r) => setTimeout(() => r(null), ms))]);
export const hosted = !!use;
export const native = () => !!window.Capacitor?.isNativePlatform?.();
let perm = null;
const perms = async (ms = 5000) => (use ? (perm ||= await lim(use('permissions'), ms)) : null);
const read = async (p, k) => { try { return await p.state(k); } catch { return null; } };
/** estado sin preguntar: 'granted' | 'prompt' | 'denied' | 'unavailable' | null (no aplica) */
export async function permState(kind) { if (!use) return null; const p = await perms(); if (!p) return 'unavailable'; return (await read(p, kind)) || 'prompt'; }
/** pregunta una sola vez; si se acepta, el sitio recarga la página */
export async function permAsk(kind) { if (!use) return null; const p = await perms(); if (!p) return 'unavailable'; const s = await read(p, kind); if (s === 'granted' || s === 'unavailable' || s === 'denied') return s; try { await p.request([kind]); } catch { return 'denied'; } return (await read(p, kind)) || 'denied'; }

// ---- copia privada en la cuenta ----
export const cloud = {
  doc: null, ready: false, last: 0, busy: false, sent: '',
  /** Lee la copia. ready solo es true si el servidor ha contestado de verdad: así nunca se pisa una partida sin haberla visto */
  async open(ms = 8000) {
    if (!use) return null; const [db, user] = await Promise.all([lim(use('db'), ms), lim(use('user'), ms)]); if (!db || !user) return null; const id = await lim(user.id(), 4000); if (!id) return null;
    try { this.doc = db.doc(`data/users/${id}/save`); } catch { return null; }
    const s = await lim(this.doc.get(), ms); if (!s || s.metadata?.fromCache) return null; this.ready = true; return s.exists ? s.data() : null;
  },
  async put(text, seen, force) { if (!this.ready || this.busy || text === this.sent || (!force && Date.now() - this.last < 45e3)) return; this.busy = true; this.last = Date.now(); try { await this.doc.set({ save: text, seen }); this.sent = text; } catch { /* se reintenta en la próxima */ } this.busy = false; },
  pause() { this.ready = false; },
};
