// Interfaz mínima sobre la jaula: retrato arriba a la izquierda, accesos arriba a la derecha y un botón de cuidados que se despliega.
// Se aparta sola si nadie toca y desaparece por completo en el modo observación.
import { h, svg, btn, ui, portrait, itemThumb, nf, sound } from './dom.js';
import { NEEDS } from '../data/config.js'; import { ITEM } from '../data/items.js'; import { wellbeing, cageFx } from '../sim/needs.js';  import * as S from './screens.js';
const MINI = [['food', '#f0a35c'], ['water', '#7fc0dd'], ['joy', '#ee8f8a']];
export class Hud {
  constructor(app) {
    this.app = app; this.idle = 0; this.trayOpen = false; this.careOpen = false; this.tool = null; this.watch = false; this.t = 0; const root = (this.el = h('div', { id: 'hud' }));
    const ib = (ic, label, on, x) => h('button.hb', { type: 'button', 'aria-label': label, onclick: (e) => { e.stopPropagation(); app.wake(); on(); }, ...x }, svg(ic));
    this.face = h('div.face'); this.nm = h('b'); this.age = h('small'); this.minis = h('div.minis', { 'aria-hidden': 'true' }); this.mini = Object.fromEntries(MINI.map(([k, c]) => { const e = h('div.mini', { style: { '--c': c } }, svg(NEEDS[k].icon)); this.minis.append(e); return [k, e]; }));
    this.who = h('button.who.gl.tl', { type: 'button', 'aria-label': 'Ficha', onclick: () => { sound('tap'); S.profile(); } }, this.face, h('div.txt', {}, this.nm, h('div.l2', {}, this.age, this.minis)));
    this.pals = h('div.pals'); this.left = h('div.tl', {}, this.who, this.pals); this.who.classList.remove('tl');
    this.coins = ui.coinPill(); this.coins.setAttribute('role', 'button'); this.coins.setAttribute('aria-label', 'Monedas'); this.coins.onclick = () => { sound('tap'); S.rewards(); };
    this.gift = h('i.pt', { hidden: true }); const bk = ib('book', 'Colección', () => { sound('tap'); S.collection(); }); bk.append(this.gift);
    this.top = h('div.tr.gl', {}, this.coins, ib('shop', 'Tienda', () => { sound('tap'); S.shop(); }), ib('box', 'Inventario', () => { sound('tap'); S.inventory(); }), bk, ib('gear', 'Ajustes', () => { sound('tap'); S.settings(); }));
    this.food = ib('bowl', 'Rellenar comida', () => app.feed()); this.water = ib('drop', 'Rellenar agua', () => app.water()); this.food.classList.add('v'); this.water.classList.add('v'); this.food.style.setProperty('--c', '#f0a35c'); this.water.style.setProperty('--c', '#7fc0dd');
    this.clean = ib('brush', 'Limpiar', () => this.setTool(this.tool === 'clean' ? null : 'clean')); this.snack = ib('carrot', 'Chuches', () => this.toggleTray()); this.sn = h('span.n'); this.snack.append(this.sn); this.tray = h('div.tray.gl', { hidden: true });
    this.main = ib('care', 'Cuidar', () => this.toggleCare()); this.dot = h('i.pt', { hidden: true }); this.main.append(this.dot); this.eye = ib('eye', 'Solo mirar', () => this.setWatch(true));
    this.bar = h('div.carebar.gl', {}, h('div.set2', {}, this.food, this.water, this.clean, this.snack), this.main, this.eye); this.care = h('div.br', {}, this.tray, this.bar);
    this.micb = h('button.micb.gl', { type: 'button', hidden: true, onclick: () => app.toggleMic() }, svg('mic'), h('i')); this.zoomb = h('button.hb.gl', { type: 'button', 'aria-label': 'Encuadre', style: 'display:none', onclick: () => app.frame() }, svg('expand')); this.bl = h('div.hbl', {}, this.zoomb, this.micb);
    this.obs = h('button.gl', { id: 'obs', type: 'button', onclick: (e) => { e.stopPropagation(); this.setWatch(false); } }, svg('eye'), 'Volver'); root.append(this.left, this.top, this.care, this.bl);
  }
  /** modo observación: solo la jaula. Un toque enseña un momento el botón de volver */
  setWatch(v) { if (v === this.watch) return; this.watch = v; if (v) { this.toggleCare(false); if (this.tool) this.setTool(null); this.peek(); } else this.obs.classList.remove('show'); sound(v ? 'open' : 'back'); this.app.wake(); this.refresh(); }
  peek() { if (!this.watch) return; this.obs.classList.add('show'); this.peekT = 2.6; }
  setTool(t) { this.tool = t; this.app.tool = t; this.clean.classList.toggle('on', t === 'clean'); sound(t ? 'sweep' : 'back'); if (t) { this.toggleTray(false); this.app.caption.show('Pasa el dedo por el serrín', null, 2.2); } }
  toggleCare(v = !this.careOpen) { if (v !== this.careOpen) sound(v ? 'open' : 'back'); this.careOpen = v; this.bar.classList.toggle('open', v); this.main.classList.toggle('on', v); for (const b of [this.food, this.water, this.clean, this.snack]) b.tabIndex = v ? 0 : -1; if (!v) { this.toggleTray(false); if (this.tool) this.setTool(null); } }
  toggleTray(v = !this.trayOpen) { this.trayOpen = v; this.tray.hidden = !v; this.snack.classList.toggle('on', v); if (v) { sound('open'); if (this.tool) this.setTool(null); this.paintTray(); } }
  paintTray() { const L = Object.entries(this.app.game.home?.snacks || {}); this.tray.replaceChildren(...(L.length ? L.slice(0, 8).map(([id, n]) => { const e = h('button.snack', { type: 'button', 'aria-label': ITEM[id].name }, itemThumb(id, 38, 32), h('span.n', {}, n)); this.dragSnack(e, id); return e; }) : [h('div.none', {}, 'No quedan chuches', btn({ c: 'sm', on: () => S.shop('snack') }, 'Comprar'))])); }
  /** arrastrar la chuche hasta la jaula o tocarla para dejarla caer cerca */
  dragSnack(e, id) {
    e.addEventListener('pointerdown', (ev) => {
      ev.preventDefault(); this.app.wake(); const g = itemThumb(id, 64, 54); g.id = 'ghost'; this.app.root.append(g); g.redraw(); let mvd = false; const [x0, y0] = this.app.local(ev);
      const place = (q) => { const [x, y] = this.app.local(q); if (Math.hypot(x - x0, y - y0) > 12) mvd = true; g.style.transform = `translate(${x}px, ${y}px) translate(-50%, -60%)`; return [x, y]; }; place(ev); const mv = (q) => { if (q.pointerId === ev.pointerId) place(q); };
      const up = (q) => { if (q.pointerId !== ev.pointerId) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); const [x, y] = place(q); g.remove(); if (q.type === 'pointercancel') return; const c = this.app.cage; if (!c) return; if (mvd) { const [wx, wy] = this.app.scene.screenToWorld(x, y); c.treat(id, Math.max(60, Math.min(c.W - 60, wx)), Math.max(-c.H + 60, Math.min(c.ground(wx) - 30, wy))); } else c.treat(id); this.app.fact('snack'); this.refresh(); this.paintTray(); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  }
  /** los demás habitantes: un toque cambia de hámster. El anillo es su estado general */
  paintPals(g) {
    const L = g.hams, k = L.map((x) => x.uid).join() + '|' + g.run?.uid + '|' + (g.slots > 0); if (k !== this.pk) { this.pk = k; this.rings = new Map(); this.pals.replaceChildren(...L.filter((x) => x !== g.run).map((x) => { const b = h('button.pal', { type: 'button', 'aria-label': `Ver a ${x.name}`, onclick: (e) => { e.stopPropagation(); this.app.wake(); sound('tap'); this.app.select(x.uid, true); } }, portrait(x.skin, 44, 42, { now: true, scale: 1.6, base: 1.34, age: x.day, pose: 'sitFront' })); this.rings.set(x.uid, b); return b; }), ...(g.slots > 0 ? [h('button.pal.add', { type: 'button', 'aria-label': 'Hay sitio para otro hámster', onclick: (e) => { e.stopPropagation(); sound('tap'); S.family(); } }, svg('plus'))] : [])); }
    for (const x of L) { const b = this.rings.get(x.uid); if (!b) continue; const n = x.needs, w = wellbeing(n) * 100, bad = Math.min(n.food, n.water, n.joy + 5) < 25; b.style.setProperty('--v', w.toFixed(0)); b.style.setProperty('--c', bad ? '#ff9b7d' : w > 60 ? '#b9dc92' : '#f3cf7f'); b.classList.toggle('bad', bad); }
  }
  refresh() {
    const { game } = this.app, run = game.run; this.el.classList.toggle('off', !run || this.app.mode !== 'cage' || this.watch || ui.stack.some((x) => x.kind !== 'dialog')); if (!run) { this.uid = null; return; }
    if (this.uid !== run.uid) { this.uid = run.uid; this.face.replaceChildren(portrait(run.skin, 64, 60, { now: true, scale: 1.75, base: 1.36, age: run.day, pose: 'sitFront' })); this.nm.textContent = run.name; }
    this.paintPals(game);
    const ms = game.now() - run.born, d = Math.floor(ms / 864e5), hh = Math.floor(ms / 36e5) % 24, a = d ? `${d} ${d === 1 ? 'día' : 'días'}` : hh ? `${hh} h` : 'Hoy'; if (this.age.textContent !== a) this.age.textContent = a;
    for (const [k] of MINI) { const v = Math.round(run.needs[k]); if (this.mini[k].v !== v) { this.mini[k].v = v; this.mini[k].style.setProperty('--v', v); this.mini[k].classList.toggle('bad', v < 25); } }
    this.who.setAttribute('aria-label', `Ficha de ${run.name}: comida ${Math.round(run.needs.food)} %, agua ${Math.round(run.needs.water)} %, felicidad ${Math.round(run.needs.joy)} %`); const w = wellbeing(run.needs); this.well = w;
    const H = game.home, fx = cageFx(H), vf = (fx.food / (fx.foodCap || 1)) * 100, vw = (fx.water / (fx.waterCap || 1)) * 100, dirty = H.poop > 5 || Math.min(...game.hams.map((x) => x.needs.clean)) < 35; this.food.style.setProperty('--v', vf.toFixed(0)); this.water.style.setProperty('--v', vw.toFixed(0)); this.food.classList.toggle('low', vf < 8); this.water.classList.toggle('low', vw < 8); this.clean.classList.toggle('low', dirty); this.dot.hidden = this.careOpen || !(vf < 12 || vw < 12 || dirty);
    const n = Object.values(H.snacks).reduce((x, y) => x + y, 0); if (this.sn.textContent !== nf(n)) { this.sn.textContent = nf(n); if (this.trayOpen) this.paintTray(); }
    const m = this.app.mic; this.micb.hidden = !m.on; this.micb.setAttribute('aria-label', 'Micrófono activo, solo mide el volumen: pulsa para apagarlo');
  }
  update(dt) {
    this.idle += dt; this.t += dt; if (this.peekT > 0 && (this.peekT -= dt) <= 0) this.obs.classList.remove('show'); const calm = this.idle > 10 && !ui.open && !this.trayOpen && !this.tool && !this.app.coach; if (calm !== this.calm) { this.calm = calm; this.el.classList.toggle('idle', calm); if (calm && this.careOpen) this.toggleCare(false); }
    if (this.app.mic.on) this.micb.style.setProperty('--l', Math.min(1, this.app.mic.level * 1.6).toFixed(2)); const z = this.app.zoomed || this.app.scene.rest > 1; if (z !== this.z) { this.z = z; this.zoomb.style.display = z ? '' : 'none'; } if (this.t > 0.25) { this.t = 0; this.refresh(); }
  }
}
export class Caption {
  constructor() { this.el = h('div', { id: 'caption', role: 'status' }); this.t = 0; }
  show(title, text, secs = 5, isNew) { this.el.replaceChildren(h('b', {}, title), text ? h('span', {}, text) : '', isNew ? h('span.new', {}, 'Primera vez') : ''); this.el.classList.add('show'); this.t = secs; }
  hide() { this.el.classList.remove('show'); this.t = 0; } update(dt) { if (this.t > 0 && (this.t -= dt) <= 0) this.el.classList.remove('show'); }
}
