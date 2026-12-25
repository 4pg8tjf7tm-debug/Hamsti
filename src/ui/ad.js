// Anuncio simulado a pantalla completa. Marcas inventadas, sin red publicitaria ni seguimiento.
// Módulo aislado: para conectar otro proveedor basta con otra función que resuelva los milisegundos vistos.
import { h, ui, sound } from './dom.js'; import { CFG } from '../data/config.js'; import { SKINS } from '../data/skins.js'; import { drawHamster } from '../art/rig.js'; import { POSES } from '../art/poses.js'; import { thumb } from '../art/scene.js'; import { ITEM } from '../data/items.js';
const D = '"Young Serif", Georgia, serif';
const ADS = [
  { n: 'Pipas Infinitas', a: '#ffd34d', b: '#ff8a3d', l: ['¿Se acaban las pipas?', 'Imposible. Son infinitas.', 'Bolsa de ∞ gramos'], it: 's_seed', p: 'eat', cta: 'Cabe en un moflete' },
  { n: 'Mofletes Fit', a: '#7fe0d0', b: '#3f8fd0', l: ['Entrena el moflete', 'Una serie de diez nueces', 'y a descansar tres días'], it: 's_worm', p: 'stand', cta: 'Resultados en 9 meses o en 9 pipas' },
  { n: 'Serrín Premium 3000', a: '#ffe7c2', b: '#d99a5b', l: ['Tan mullido', 'que tu casa', 'le dará envidia a tu cama'], it: 'hammock', p: 'sleepBack', cta: 'Con aroma a siesta' },
  { n: 'Academia de Siestas', a: '#8f86e8', b: '#40348f', l: ['Matrícula abierta', 'Profesorado dormido', 'Título plastificado'], it: 'moonlamp', p: 'sleep', cta: 'El examen es roncar' },
  { n: 'Rueda Air', a: '#ff9ac0', b: '#d9477f', l: ['Corre sin llegar', 'más lejos que nunca', 'Ahora con más círculo'], it: 'wheel_basic', p: 'wheel', cta: 'Kilómetros que no van a ningún sitio' },
  { n: 'Seguros Semilla', a: '#bfe78a', b: '#4f9f5a', l: ['¿Y si un ovni?', '¿Y si un ganso?', 'Cubrimos lo improbable'], it: 'gnome', p: 'wave', cta: 'Letra pequeña: ñam' },
];
/** Muestra el anuncio y resuelve con los ms vistos (0 si se sale antes). onReward se ejecuta al cerrar con la X */
export function showAd({ reward, onClose }) {
  const ad = ADS[(Math.random() * ADS.length) | 0], sk = SKINS[(Math.random() * 28) | 0]; const cv = h('canvas'), num = h('i', {}, String(CFG.adMs / 1000)), x = h('button.x', { 'aria-label': 'Cerrar el anuncio', disabled: true }, num); let seen = 0, t = 0, over = false, last = performance.now(), raf; const out = h('button.out', {}, 'Salir sin premio');
  const el = h('div.ad', {}, cv, h('div.lab', {}, 'Anuncio simulado: producto inventado'), x, out); const s = ui.push(el, { lock: true, kind: 'ad' }); const c = cv.getContext('2d');
  const end = (ms) => { if (over) return; over = true; cancelAnimationFrame(raf); ui.pop(s); onClose(ms); }; x.onclick = () => { if (seen >= CFG.adMs) { sound('back'); end(seen); } }; out.onclick = () => { sound('back'); end(0); };
  const fit = () => { const k = Math.min(2, devicePixelRatio || 1); cv.width = cv.clientWidth * k; cv.height = cv.clientHeight * k; }; fit();
  const txt = (s2, X, Y, sz, col = '#fff', al = 'left', rot = 0) => { c.save(); c.translate(X, Y); c.rotate(rot); c.font = `${sz}px ${D}`; c.textAlign = al; c.lineJoin = 'round'; c.lineWidth = sz * 0.12; c.strokeStyle = 'rgba(48,22,8,.6)'; c.strokeText(s2, 0, 0); c.fillStyle = col; c.fillText(s2, 0, 0); c.restore(); };
  const loop = (now) => { if (over) return; const dt = Math.min(250, now - last); last = now; if (document.visibilityState === 'visible') { seen += dt; t += dt / 1000; } if (cv.width !== Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1))) fit();
    const W = 1000, k = cv.width / W, H = cv.height / k; c.setTransform(k, 0, 0, k, 0, 0); const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, ad.a); g.addColorStop(1, ad.b); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,255,255,.16)'; c.save(); c.translate(270, H * 0.55); c.rotate(t * 0.15); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(1200, -110); c.lineTo(1200, 110); c.fill(); } c.restore();
    const ph = Math.min(3, Math.floor(t / 3.6)); const pop = Math.min(1, (t - ph * 3.6) * 4); const e = 1 + 0.18 * Math.sin(pop * Math.PI); const f = POSES[ad.p] ? ad.p : 'sitFront'; c.fillStyle = 'rgba(60,15,0,.22)'; c.beginPath(); c.ellipse(270, H * 0.86, 150, 18, 0, 0, 7); c.fill(); c.save(); c.translate(270, H * 0.86 - Math.abs(Math.sin(t * 3)) * 12); c.scale(2 * (H / 460), 2 * (H / 460)); drawHamster(c, sk, POSES[f](t), { t }); c.restore();
    if (ITEM[ad.it]) { c.save(); c.translate(800 - 85, H * 0.66 - 70 + Math.sin(t * 2) * 10); c.rotate(Math.sin(t * 1.3) * 0.08); thumb(c, ITEM[ad.it], 170, 140, {}); c.restore(); }
    if (ph < 3) txt(ad.l[ph], 720, H * 0.34, 46 * e, '#fff', 'center', -0.03); else { txt(ad.n, 720, H * 0.32, 60 * e, '#fff3c4', 'center', -0.03); txt(ad.cta, 720, H * 0.44, 28, '#fff', 'center'); }
    const left = Math.max(0, CFG.adMs - seen); x.style.setProperty('--v', Math.min(100, (seen / CFG.adMs) * 100)); const L = left > 0 ? String(Math.ceil(left / 1000)) : '✕'; if (num.textContent !== L) { num.textContent = L; if (L === '✕') { x.disabled = false; x.classList.add('ready'); out.hidden = true; sound('bell'); } } raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame((n) => { last = n; loop(n); }); void reward; return { skipTo: (ms) => { seen = Math.max(seen, ms); } };
}
