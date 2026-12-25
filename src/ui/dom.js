// Utilidades de interfaz: creación de nodos, lienzos de retrato y gestor de pantallas.
import { icon } from './icons.js';
import { SKIN } from '../data/skins.js';
import { ITEM } from '../data/items.js';
import { Scene, thumb } from '../art/scene.js';
export { icon };
export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, props = {}, ...kids) {
  const [t, ...cls] = tag.split('.'); const e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const k in props) { const v = props[k]; if (v == null || v === false) continue; if (k === 'html') e.innerHTML = v; else if (k === 'class') e.className += ' ' + v; else if (k === 'style') { if (typeof v === 'string') e.style.cssText = v; else for (const s in v) s.startsWith('--') ? e.style.setProperty(s, v[s]) : (e.style[s] = v[s]); } else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(3)) if (c != null && c !== false) e.append(c.nodeType ? c : String(c)); return e;
}
export const add = (e, ...kids) => { for (const c of kids.flat(3)) if (c != null && c !== false) e.append(c); return e; };
export const svg = (n, cls) => { const s = document.createElement('span'); s.className = 'icw'; s.innerHTML = icon(n, cls); return s; };
let snd = () => {}; export const setSound = (f) => { snd = f; }; export const sound = (id, o) => snd(id, o);
export const btn = (o, ...kids) => h('button.btn' + (o.c ? '.' + o.c.split(' ').join('.') : ''), { type: 'button', 'aria-label': o.label, disabled: o.off || null, onclick: (e) => { e.stopPropagation(); sound(o.s || 'tap'); o.on?.(e); } }, o.ic ? svg(o.ic) : null, ...kids);

// ---- trabajos de dibujo repartidos entre fotogramas ----
const Q = []; const anims = new Set();
export const later = (f) => Q.push(f);
export function uiTick(dt) { const t0 = performance.now(); while (Q.length && performance.now() - t0 < 6) { try { Q.shift()(); } catch (e) { console.error(e); } } for (const a of anims) { if (!a.cv.isConnected) { if (a.seen) anims.delete(a); continue; } a.seen = true; a.t += dt; a.acc = (a.acc || 0) + dt; if (a.acc < 1 / 32) continue; a.acc = 0; a.f(a.t); } }
const DPR = () => Math.min(2, window.devicePixelRatio || 1) * Math.max(1, parseFloat(getComputedStyle(document.documentElement).fontSize) / 16);
export function canvas(w, h2, draw, { anim = false, now = false, cls = '' } = {}) { const cv = document.createElement('canvas'); const k = DPR(); cv.width = Math.round(w * k); cv.height = Math.round(h2 * k); cv.style.width = w / 16 + 'rem'; cv.style.height = h2 / 16 + 'rem'; cv.className = cls; const c = cv.getContext('2d'); const go = (t = 0) => { c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h2); draw(c, t, w, h2); }; if (anim) { anims.add({ cv, t: Math.random() * 4, f: go }); go(0); } else if (now) go(); else later(go); cv.redraw = go; return cv; }
/** retrato de una apariencia; age afecta sutilmente al dibujo */
const FIT = { epico: 0.84, legendario: 0.8, mitico: 0.8, raro: 0.9 }; // colas y adornos largos necesitan aire
export const portrait = (skin, w, h2, o = {}) => canvas(w, h2, (c, t) => Scene.portrait(c, SKIN[skin], w, h2, { pose: o.poseAt ? o.poseAt(t) : o.pose, t: t + (o.t0 || 0), scale: (o.scale || 1) * (FIT[SKIN[skin].rarity] || 0.97), silhouette: o.sil, age: o.age, noFx: !o.anim, base: o.base, ...(o.extra || {}) }), { anim: o.anim, now: o.now });
export const itemThumb = (id, w, h2, st) => canvas(w, h2, (c) => thumb(c, ITEM[id], w, h2, st));

// ---- formato ----
/** cuerpo de letra de cifras: sin números elzevirianos */
export const nf = (n, d = 0) => Number(n || 0).toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: 0 });
export const pc = (n) => (n >= 1 ? nf(n, 2) : nf(n, 3)) + ' %';
export function dur(ms, short) { const m = Math.floor(ms / 6e4), hh = Math.floor(m / 60), d = Math.floor(hh / 24); if (short) return d ? `${d} d ${hh % 24} h` : hh ? `${hh} h ${m % 60} min` : `${m} min`; const P = (n, a, b) => `${n} ${n === 1 ? a : b}`; if (d) return P(d, 'día', 'días') + (hh % 24 ? ` y ${P(hh % 24, 'hora', 'horas')}` : ''); if (hh) return P(hh, 'hora', 'horas') + (m % 60 ? ` y ${P(m % 60, 'minuto', 'minutos')}` : ''); return P(Math.max(1, m), 'minuto', 'minutos'); }
export const when = (t) => new Date(t).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
export const whenH = (t) => new Date(t).toLocaleString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

// ---- pantallas apiladas ----
export const ui = {
  root: null, stack: [], onchange: null,
  get open() { return this.stack.length > 0; },
  push(el, o = {}) { const it = { el, ...o }; const top = this.stack.at(-1), sw = o.kind === 'sheet' && top?.kind === 'sheet'; this.stack.push(it); this.root.append(el); el.classList.add('enter'); if (sw) top.el.style.background = 'none'; requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('enter'))); for (const t of document.querySelectorAll('#toasts > *')) t.remove(); if (o.sound !== false) sound('open'); this.onchange?.(); return it; },
  pop(it = this.stack.at(-1)) { if (!it || it.closing) return; const i = this.stack.indexOf(it); if (i < 0) return; it.closing = true; this.stack.splice(i, 1); const top = this.stack.at(-1); if (top?.kind === 'sheet') top.el.style.background = ''; it.el.classList.add('leave'); it.el.style.pointerEvents = 'none'; setTimeout(() => it.el.remove(), 280); it.onclose?.(); this.onchange?.(); },
  closeAll() { while (this.stack.length) this.pop(); },
  back() { const it = this.stack.at(-1); if (it && it.lock) return true; if (it) { sound('back'); this.pop(it); return true; } return false; },
  /** panel que entra por la derecha y deja ver la jaula. body(el, sheet) rellena; sheet.refresh() lo vuelve a pintar */
  sheet({ title, body, cls = '', coins, side, onclose }) {
    const main = h('div.sheet-body'), nested = this.stack.at(-1)?.kind === 'sheet'; const ttl = h('div.sheet-title', {}, h('h2', {}, title));
    const head = h('header.sheet-head', {}, nested ? btn({ ic: 'left', c: 'round', label: 'Volver', s: 'back', on: () => this.pop(s) }) : null, ttl, h('div.sheet-side', {}, side || null, coins ? this.coinPill() : null, btn({ ic: 'x', c: 'round close', label: 'Cerrar', s: 'back', on: () => (this.stack.some((x) => x.lock) ? this.pop(s) : this.closeAll()) })));
    const el = h('div.layer', { onclick: (e) => { if (e.target === el) { sound('back'); this.pop(s); } } }, h('section.sheet.' + (cls || 'std'), { role: 'dialog', 'aria-label': title }, head, main)); const s = this.push(el, { onclose, kind: 'sheet', id: title }); s.main = main; s.head = ttl; s.refresh = () => { const q = () => [...main.querySelectorAll('.scroll, .strip')]; const sc = q().map((x) => [x.scrollTop, x.scrollLeft]); main.replaceChildren(); body(main, s); q().forEach((x, i) => { if (sc[i]) { x.scrollTop = sc[i][0]; x.scrollLeft = sc[i][1]; } }); }; s.refresh(); return s;
  },
  dialog({ title, text, art, buttons = [], cls = '', lock, body }) { const el = h('div.layer.dim', {}, h('section.dialog.' + (cls || 'std'), { role: 'alertdialog', 'aria-label': title }, art || null, h('div.dialog-in', {}, title ? h('h2', {}, title) : null, text ? h('p', {}, text) : null, body || null, buttons.length ? h('div.row.btns', {}, buttons.map((b) => btn({ ...b, on: () => { if (!b.keep) this.pop(s); b.on?.(); } }, b.t))) : null))); const s = this.push(el, { lock, kind: 'dialog' }); return s; },
  coinPill() { const e = h('div.coins', {}, svg('coin'), h('b', {}, '0')); this.coinEls.add(e); this.paintCoins(); return e; },
  coinEls: new Set(), coins: () => 0, shown: null,
  paintCoins() { const v = this.coins(); if (this.shown === null) this.shown = v; for (const e of this.coinEls) { if (e.isConnected || !e.was) { if (e.isConnected) e.was = 1; e.querySelector('b').textContent = nf(Math.round(this.shown)); } else this.coinEls.delete(e); } },
  tickCoins(dt) { const v = this.coins(); if (this.shown === null || Math.abs(this.shown - v) < 0.6) { if (this.shown !== v) { this.shown = v; this.paintCoins(); } return; } this.shown += (v - this.shown) * Math.min(1, dt * 7); this.paintCoins(); },
  queue: [], wait: 0, /** los logros esperan a que no haya ventanas delante, salen de uno en uno y se van solos */
  later(o) { if (this.queue.length < 8) this.queue.push(o); }, tickQueue(dt, free) { this.wait -= dt; if (free && this.wait <= 0 && this.queue.length) { this.wait = 1.5; this.toast(this.queue.shift()); } },
  toast(o) { const box = $('#toasts'); const e = h('div.toast', { class: o.c || '' }, o.el || svg(o.ic || 'star'), h('div', {}, h('b', {}, o.title), o.text ? h('span', {}, o.text) : null)); box.append(e); if (o.s) sound(o.s); while (box.children.length > 2) box.firstChild.remove(); setTimeout(() => { e.classList.add('leave'); setTimeout(() => e.remove(), 300); }, o.ms || 2800); return e; },
};
export const bar = (v, col, cls = '') => h('i.bar', { class: cls }, h('i', { style: { width: Math.max(0, Math.min(100, v)) + '%', background: col || null } }));
export function toggle(v, on, label) { const b = h('button.toggle', { type: 'button', role: 'switch', 'aria-checked': String(!!v), 'aria-label': label, onclick: () => { v = !v; b.setAttribute('aria-checked', String(v)); sound('tap'); on(v); } }, h('i')); b.set = (x) => { v = x; b.setAttribute('aria-checked', String(!!x)); }; return b; }
/** selector de pestañas; on(id) al cambiar */
export function seg(L, cur, on) { const e = h('div.seg', { role: 'tablist' }, L.map(([id, n]) => h('button', { type: 'button', role: 'tab', class: id === cur ? 'on' : '', 'aria-selected': String(id === cur), onclick: (q) => { sound('tap'); for (const b of e.children) { const t = b === q.currentTarget; b.classList.toggle('on', t); b.setAttribute('aria-selected', String(t)); } on(id); } }, n))); return e; }
/** fila deslizante de filtros */
export function chips(L, cur, on) { const e = h('div.strip.chips', { role: 'tablist' }, L.map(([id, n, ic, x]) => h('button', { type: 'button', role: 'tab', class: id === cur ? 'on' : '', onclick: (q) => { sound('tap'); for (const b of e.children) b.classList.toggle('on', b === q.currentTarget); on(id); } }, ic ? svg(ic) : null, n, x ? h('span.n', {}, x) : null))); requestAnimationFrame(() => { const o = e.querySelector('.on'); if (o && o.offsetLeft > e.clientWidth - 120) e.scrollLeft = o.offsetLeft - 60; }); return e; }
export function slider(v, min, max, on, label) { const s = h('input.slider', { type: 'range', min, max, step: (max - min) / 50, 'aria-label': label }); s.value = v; const f = () => s.style.setProperty('--v', ((s.value - min) / (max - min)) * 100 + '%'); f(); s.addEventListener('input', () => { f(); on(+s.value); }); return s; }
