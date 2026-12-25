// Guardado permanente. Tres capas en el mismo dispositivo, para que un cierre brusco o una limpieza no se lleve la partida:
//   1. localStorage: instantáneo, sirve incluso cuando el sistema cierra la app de golpe.
//   2. IndexedDB: la copia principal a largo plazo, con las últimas versiones buenas.
//   3. Cache Storage: una copia suelta que solo se consulta si las otras dos están vacías.
// Todas llevan versión y suma de comprobación. Al abrir gana la más reciente que esté sana.
import { hash } from './math.js';
export const SAVE_V = 3;
const mem = new Map();
let store = null;
try { const k = '__t'; globalThis.localStorage.setItem(k, '1'); globalThis.localStorage.removeItem(k); store = globalThis.localStorage; } catch { store = null; }
const raw = { get: (k) => { try { return store ? store.getItem(k) : mem.get(k) ?? null; } catch { return mem.get(k) ?? null; } }, set: (k, v) => { mem.set(k, v); try { store?.setItem(k, v); return true; } catch { return false; } }, del: (k) => { mem.delete(k); try { store?.removeItem(k); } catch { /* nada */ } } };
let ns = 'vdp.hamster'; export const setNamespace = (dev) => { ns = dev ? 'vdp.hamster.dev' : 'vdp.hamster'; };

// ---- migraciones: MIGR[n] convierte de la versión n a la n+1. Nunca se borra una partida por ser antigua ----
export const MIGR = {
  // v1 → v2: desaparece el canguro. El tiempo que ya había cubierto no cuenta en contra: es como si la jaula hubiera estado en pausa.
  1(d) {
    const r = d.run; if (r) {
      const s = r['sit' + 'ter']; delete r['sit' + 'ter']; if (r.acc) delete r.acc.sit;
      const paused = s?.on ? Math.max(0, Math.min(Date.now(), s.until) - r.lastSim) : 0; if (paused) { r.lastSim += paused; r.born += paused; if (d.pets?.[r.uid]) d.pets[r.uid].born = r.born; if (r.macro) r.macro.until += paused; }
    }
    d.settings = { sfx: 0.8, music: 0.35, haptics: true, ...d.settings }; delete d.dailyAdHistory; return d;
  },
  // v2 → v3: la partida pasa a ser un hogar (jaula y objetos) con hasta cinco hámsteres. El que había se queda con todo lo suyo.
  2(d) {
    d.seen = d.album || {}; delete d.album; d.farewell = d.farewell && !Array.isArray(d.farewell) ? [{ last: true, lv: 0, left: [], ...d.farewell }] : d.farewell || []; d.home = null; d.sel = null; const r = d.run; delete d.run; d.stats ||= {}; d.stats.adopted = Math.max(d.stats.adopted || 0, Object.keys(d.pets || {}).length);
    if (r) {
      const { items = [], snacks = {}, poop = 0, reserve = { food: 0, water: 0 }, bowl = 0, bottle = 0, sub, ...h } = r; void sub; let b = false, w = false; for (const it of items) { if (!it.on || it.fill !== undefined) continue; if (!b && /^bowl_/.test(it.id)) { it.fill = bowl; b = true; } else if (!w && /^bottle_|^fountain$/.test(it.id)) { it.fill = bottle; w = true; } }
      for (const it of items) if (/^(bowl|bottle)_|^fountain$/.test(it.id)) it.fill ??= 0; d.home = { lv: 0, started: h.born, lastSim: h.lastSim, hams: [h], reserve, poop, snacks, sub: null, crumbs: [], items }; d.sel = h.uid;
    } return d;
  },
};
export function migrate(d) { while ((d.v || 1) < SAVE_V) { const v = d.v || 1; d = MIGR[v] ? MIGR[v](d) : d; d.v = v + 1; } return d; }
export const pack = (d) => { const s = JSON.stringify(d); return hash(s).toString(36) + '|' + s; };
export const unpack = (t) => { if (!t || typeof t !== 'string') return null; const i = t.indexOf('|'); if (i < 0) return null; const s = t.slice(i + 1); if (hash(s).toString(36) !== t.slice(0, i)) return null; try { return migrate(JSON.parse(s)); } catch { return null; } };

// ---- IndexedDB ----
const DB = 'vdp-hamster', ST = 'partidas'; let dbp = null;
const db = () => (dbp ||= new Promise((ok) => { try { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore(ST); q.onsuccess = () => { q.result.onversionchange = () => { q.result.close(); dbp = null; }; q.result.onclose = () => { dbp = null; }; ok(q.result); }; q.onerror = q.onblocked = () => ok(null); } catch { ok(null); } }));
const tx = async (mode, f) => { const d = await db(); if (!d) return null; return new Promise((ok) => { try { const t = d.transaction(ST, mode), r = f(t.objectStore(ST)); t.oncomplete = () => ok(r?.result ?? true); t.onerror = t.onabort = () => ok(null); } catch { dbp = null; ok(null); } }); };
const CACHE = 'vdp-hamster-copia'; const cacheUrl = () => new URL('./__copia/' + ns, globalThis.location?.href || 'http://x/').href;
let pend = null, busy = null, lastCopy = 0, idbOk = false, savedAt = 0;
/** escribe siempre lo último que haya pendiente; las escrituras nunca se solapan */
function flush() { return (busy ||= (async () => { while (pend) { const { key, t } = pend; pend = null; const old = lastCopy && Date.now() - lastCopy < 6e5 ? null : 1; if (old) { lastCopy = Date.now(); await tx('readwrite', (s) => { const g = s.get(key + '.a'); g.onsuccess = () => { if (g.result) s.put(g.result, key + '.b'); s.put(t, key + '.a'); }; return null; }); try { if (globalThis.caches) await (await caches.open(CACHE)).put(cacheUrl(), new Response(t)); } catch { /* opcional */ } } else await tx('readwrite', (s) => s.put(t, key + '.a')); if (dbp) idbOk = !!(await dbp); } })().finally(() => { busy = null; })); }
export const persistent = () => !!store || idbOk;
export const lastSaved = () => savedAt;
let n = 0;
/** guarda ya en localStorage y encola la copia de IndexedDB */
export function save(d) { const t = pack(d); const ok = raw.set(ns + '.a', t); if (++n % 6 === 1) raw.set(ns + '.b', t); savedAt = Date.now(); if (globalThis.indexedDB) { pend = { key: ns, t }; flush(); } return ok || idbOk; }
/** espera a que la copia de IndexedDB esté escrita */
export const settled = async () => { while (pend || busy) await flush(); };
const newest = (L) => L.filter((x) => x.d).sort((a, b) => (b.d.lastSeen || 0) - (a.d.lastSeen || 0))[0];
/** lectura inmediata (localStorage) */
export function load() { const a = unpack(raw.get(ns + '.a')), b = unpack(raw.get(ns + '.b')); if (a) return { data: a, recovered: false }; if (b) return { data: b, recovered: true }; return { data: null, recovered: false }; }
/** lectura completa: compara todas las capas y se queda con la más reciente */
export async function loadAll() {
  const L = [{ d: unpack(raw.get(ns + '.a')), main: true }, { d: unpack(raw.get(ns + '.b')) }]; const had = !!raw.get(ns + '.a');
  if (globalThis.indexedDB) { const g = await Promise.race([Promise.all(['.a', '.b'].map((k) => tx('readonly', (s) => s.get(ns + k)))), new Promise((r) => setTimeout(() => r([]), 3000))]); L.push({ d: unpack(g[0]), main: true }, { d: unpack(g[1]) }); idbOk = !!(dbp && (await Promise.race([dbp, new Promise((r) => setTimeout(r, 50))]))); }
  let w = newest(L); if (!w && globalThis.caches) try { const r = await (await caches.open(CACHE)).match(cacheUrl()); if (r) w = { d: unpack(await r.text()) }; } catch { /* opcional */ }
  return { data: w?.d || null, recovered: !!w && !w.main && had };
}
export function wipe() { raw.del(ns + '.a'); raw.del(ns + '.b'); lastCopy = 0; pend = null; const k = ns; busy = (busy || Promise.resolve()).then(async () => { await tx('readwrite', (s) => { s.delete(k + '.a'); return s.delete(k + '.b'); }); try { await globalThis.caches?.delete(CACHE); } catch { /* */ } }).finally(() => { busy = null; if (pend) flush(); }); }
/** pide al navegador que no vacíe este almacén cuando falte espacio (no muestra avisos) */
export async function keep() { try { return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false; } catch { return false; } }

// ---- copias que se pueden llevar a otro sitio ----
export const exportText = (d) => btoa(unescape(encodeURIComponent(pack(d))));
export const importText = (t) => { try { return unpack(decodeURIComponent(escape(atob(t.trim())))); } catch { return null; } };
const PRE = 'HAM2.'; const pipe = async (bytes, S) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(S)).arrayBuffer());
/** código corto (comprimido) si el navegador sabe; si no, el de siempre */
export async function exportCode(d) { if (typeof CompressionStream === 'undefined') return exportText(d); try { const z = await pipe(new TextEncoder().encode(pack(d)), new CompressionStream('deflate-raw')); let s = ''; for (let i = 0; i < z.length; i += 8192) s += String.fromCharCode(...z.subarray(i, i + 8192)); return PRE + btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, ''); } catch { return exportText(d); } }
export async function importCode(t) { t = String(t || '').replace(/\s+/g, '').replace(/^.*#partida=/, ''); if (!t.startsWith(PRE)) return importText(t); try { const b = atob(t.slice(PRE.length).replaceAll('-', '+').replaceAll('_', '/')); return unpack(new TextDecoder().decode(await pipe(Uint8Array.from(b, (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw')))); } catch { return null; } }
