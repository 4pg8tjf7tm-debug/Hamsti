// Puente con la app de Android y iPhone (Capacitor). La web normal no llega a descargarlo.
import { registerPlugin } from '@capacitor/core'; import { App } from '@capacitor/app'; import { Haptics, ImpactStyle } from '@capacitor/haptics'; import { Preferences } from '@capacitor/preferences';
const Jaula = registerPlugin('Jaula'); const KEY = 'partida'; let sub = null, last = 0, sent = '';

/** Acelerómetro del aparato. No necesita permiso en ninguno de los dos sistemas. */
export const tiltSource = {
  async start(feed) { sub ||= await Jaula.addListener('tilt', (e) => feed([e.x, e.y, e.z], 0.02, e.r)); return (await Jaula.start()).ok; },
  async stop() { await Jaula.stop(); await sub?.remove(); sub = null; },
};
/** Segunda copia fuera del navegador interno: el sistema podría vaciarlo si falta espacio. */
export const vault = {
  async read() { try { return (await Preferences.get({ key: KEY })).value; } catch { return null; } },
  async write(text, force) { if (text === sent || (!force && Date.now() - last < 20e3)) return; last = Date.now(); try { await Preferences.set({ key: KEY, value: text }); sent = text; } catch { /* se reintenta */ } },
};
export function vib(ms) { Haptics.impact({ style: ms < 14 ? ImpactStyle.Light : ImpactStyle.Medium }).catch(() => { }); }
/** back() devuelve false si no queda nada que cerrar: entonces la app pasa a segundo plano, no se cierra */
export function lifecycle({ back, away, here }) {
  App.addListener('backButton', () => { if (!back()) App.minimizeApp(); }); App.addListener('pause', away); App.addListener('resume', here);
  // con el teclado en pantalla, lo que se escribe sube a la parte visible
  const root = document.querySelector('#ui'); root.style.transition = 'transform .2s'; const off = () => { root.style.transform = ''; };
  addEventListener('focusin', (e) => { if (!/INPUT|TEXTAREA/.test(e.target.tagName) || /range|checkbox/.test(e.target.type)) return; const r = e.target.getBoundingClientRect(), up = r.bottom - innerHeight * 0.42; if (up > 0 && innerWidth > innerHeight) root.style.transform = `translateY(${-Math.min(up, r.top - 8)}px)`; }); addEventListener('focusout', off);
}
